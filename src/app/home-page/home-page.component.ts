// eslint-disable-next-line max-classes-per-file
import { AsyncPipe } from '@angular/common';
import {
  Component,
  OnInit,
} from '@angular/core';
import {
  ActivatedRoute,
  Router,
  RouterLink,
} from '@angular/router';
import {
  NgbCarouselConfig,
  NgbCarouselModule,
} from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  BehaviorSubject,
  firstValueFrom,
  forkJoin,
  Observable,
} from 'rxjs';
import {
  map,
  take,
} from 'rxjs/operators';

import { environment } from '../../environments/environment';
import {
  SortDirection,
  SortOptions,
} from '../core/cache/models/sort-options.model';
import { ConfigurationDataService } from '../core/data/configuration-data.service';
import { ItemDataService } from '../core/data/item-data.service';
import { RemoteData } from '../core/data/remote-data';
import { SiteDataService } from '../core/data/site-data.service';
import { ConfigurationProperty } from '../core/shared/configuration-property.model';
import { DSpaceObjectType } from '../core/shared/dspace-object-type.model';
import { HALEndpointService } from '../core/shared/hal-endpoint.service';
import { Item } from '../core/shared/item.model';
import { getFirstCompletedRemoteData } from '../core/shared/operators';
import { SearchService } from '../core/shared/search/search.service';
import { Site } from '../core/shared/site.model';
import { UsageReport } from '../core/statistics/models/usage-report.model';
import { UsageReportDataService } from '../core/statistics/usage-report-data.service';
import { ClarinItemBoxViewComponent } from '../shared/clarin-item-box-view/clarin-item-box-view.component';
import {
  isEmpty,
  isUndefined,
} from '../shared/empty.util';
import { PaginationComponentOptions } from '../shared/pagination/pagination-component-options.model';
import { RSSComponent } from '../shared/rss-feed/rss.component';
import { FacetValue } from '../shared/search/models/facet-value.model';
import { FilterType } from '../shared/search/models/filter-type.model';
import { PaginatedSearchOptions } from '../shared/search/models/paginated-search-options.model';
import { SearchFilterConfig } from '../shared/search/models/search-filter-config.model';
import { SearchObjects } from '../shared/search/models/search-objects.model';
import { ThemedSearchFormComponent } from '../shared/search-form/themed-search-form.component';

const MAX_TRUNCATE_LENGTH = 20;

/**
 * The home page component customized for the CLARIN-DSpace.
 */
@Component({
  selector: 'ds-base-home-page',
  styleUrls: ['./home-page.component.scss'],
  templateUrl: './home-page.component.html',
  providers: [NgbCarouselConfig],
  imports: [
    AsyncPipe,
    ClarinItemBoxViewComponent,
    NgbCarouselModule,
    RouterLink,
    RSSComponent,
    ThemedSearchFormComponent,
    TranslateModule,
  ],
})
export class HomePageComponent implements OnInit {

  slides = [
    { name: 'Linguistic Data', short: 'LData' },
    { name: 'Deposit Free And Save', short: 'Free Deposit' },
    { name: 'Citation', short: 'Citation' },
  ];

  site$: Observable<Site>;
  recentSubmissionspageSize: number;

  authors$: BehaviorSubject<FastSearchLink[]> = new BehaviorSubject<FastSearchLink[]>([]);
  subjects$: BehaviorSubject<FastSearchLink[]> = new BehaviorSubject<FastSearchLink[]>([]);
  languages$: BehaviorSubject<FastSearchLink[]> = new BehaviorSubject<FastSearchLink[]>([]);

  newItems$: BehaviorSubject<Item[]> = new BehaviorSubject<Item[]>([]);
  topItems$: BehaviorSubject<Item[]> = new BehaviorSubject<Item[]>([]);

  /**
   * Boxes still waiting for their request. They keep their loaded height until it completes.
   */
  loading = new Set<string>(['author', 'subjectFirstValue', 'language', 'new-items']);

  siteId: string;

  baseUrl = '';

  /**
   * Link to the search page
   */
  searchLink: string;

  constructor(
    private route: ActivatedRoute, config: NgbCarouselConfig,
    protected searchService: SearchService,
    protected halService: HALEndpointService,
    protected configurationService: ConfigurationDataService,
    protected usageReportService: UsageReportDataService,
    protected siteService: SiteDataService,
    protected itemService: ItemDataService,
    protected router: Router,
  ) {
    this.recentSubmissionspageSize = environment.homePage.recentSubmissions.pageSize;
    config.interval = 5000;
    config.keyboard = false;
    config.showNavigationArrows = false;
    config.showNavigationIndicators = false;
    config.pauseOnHover = false;
  }

  ngOnInit(): void {
    this.site$ = this.route.data.pipe(
      map((data) => data.site as Site),
    );
    this.assignSiteId();

    this.searchLink = this.searchService.getSearchLink();

    // Load the most used authors, subjects and language (ISO)
    this.loadAuthors();
    this.loadSubject();
    this.loadLanguages();

    // Load the most viewed Items and the new Items
    void this.loadTopItems();
    this.loadNewItems();
  }

  /**
   * Get the last added Items.
   * @private
   */
  private loadNewItems() {
    const paginationOptions = Object.assign(new PaginationComponentOptions(), {
      id: 'new-items',
      currentPage: 1,
      pageSize: 3,
    });

    const sortConfiguration = new SortOptions('dc.date.accessioned', SortDirection.DESC);
    this.searchService.search<Item>(
      new PaginatedSearchOptions({
        configuration: 'homepage',
        pagination: paginationOptions,
        sort: sortConfiguration,
        dsoTypes: [DSpaceObjectType.ITEM],
      }))
      .pipe(getFirstCompletedRemoteData())
      .subscribe((rd: RemoteData<SearchObjects<Item>>) => {
        const searchedItems: Item[] = [];
        rd.payload?.page?.forEach(searchObject => {
          searchedItems.push(searchObject?.indexableObject);
        });
        this.newItems$.next(searchedItems);
        this.loading.delete('new-items');
      });
  }

  /**
   * Get the most viewed Items from the Solr statistics.
   * @private
   */
  private async loadTopItems() {
    const maxTopItemsCount = 3;
    const usageReports = await this.getItemUsageReports();
    const topPoints = (usageReports?.[0]?.points ?? []).slice(0, maxTopItemsCount);

    forkJoin(topPoints.map((point) => this.itemService.findById(point.id).pipe(getFirstCompletedRemoteData())))
      .subscribe((items: RemoteData<Item>[]) => {
        this.topItems$.next(items.filter((rd) => rd.hasSucceeded).map((rd) => rd.payload));
      });
  }

  /**
   * Get usage reports for the viewing The Most Viewed Items
   * @private
   */
  private getItemUsageReports(): Promise<UsageReport[]> {
    const uri = this.halService.getRootHref() + '/core/sites/' + this.siteId;

    return firstValueFrom(this.usageReportService.searchStatistics(uri, 0, 10).pipe(take(1)));
  }

  private assignSiteId() {
    this.site$
      .pipe(take(1))
      .subscribe((site: Site) => {
        this.siteId = site?.uuid;
      });
  }

  /**
   * Load the most used authors.
   * @private
   */
  private loadAuthors() {
    const facetName = 'author';
    void this.getFastSearchLinks(facetName, this.authors$);
  }

  /**
   * Load the most used subjects.
   * @private
   */
  private loadSubject() {
    const facetName = 'subjectFirstValue';
    void this.getFastSearchLinks(facetName, this.subjects$);
  }

  /**
   * Load the most used languages.
   * @private
   */
  private loadLanguages() {
    const facetName = 'language';
    void this.getFastSearchLinks(facetName, this.languages$);
  }

  /**
   * Get the `authors/subjects/languages` from the Solr statistics.
   * @param facetName
   * @param behaviorSubject
   */
  async getFastSearchLinks(facetName: string, behaviorSubject: BehaviorSubject<FastSearchLink[]>) {
    await this.assignBaseUrl();
    if (isEmpty(this.baseUrl)) {
      // The links are built from the UI url; without it the box has nothing to show.
      this.loading.delete(facetName);
      return;
    }
    const searchFilter: SearchFilterConfig = Object.assign(new SearchFilterConfig(), {
      name: facetName,
      filterType: FilterType.text,
      hasFacets: false,
      isOpenByDefault: false,
      pageSize: 5,
      _links: {
        self: {
          href: this.halService.getRootHref() + '/discover/facets/' + facetName,
        },
      },
    });
    const searchOptions: PaginatedSearchOptions = new PaginatedSearchOptions({ configuration: 'homepage' });
    this.searchService.getFacetValuesFor(searchFilter, 1, searchOptions)
      .pipe(getFirstCompletedRemoteData())
      .subscribe(rd => {
        this.loading.delete(facetName);
        rd.payload?.page?.forEach((facetValue: FacetValue) => {
          const restSearchUrl = facetValue?._links?.search?.href;
          if (isUndefined(restSearchUrl)) {
            return;
          }
          // Only the query is used: on the server the link can start with the internal address of the REST API
          const updatedSearchUrl = this.baseUrl + '/search' + restSearchUrl.substring(restSearchUrl.indexOf('?'));
          const fastSearchLink: FastSearchLink = Object.assign(new FastSearchLink(), {
            name: this.truncateText(facetValue.value),
            occurrences: facetValue.count,
            url: updatedSearchUrl,
          });
          behaviorSubject.value.push(fastSearchLink);
        });
      });
  }

  /**
   * Load the UI url from the server configuration.
   */
  getBaseUrl(): Promise<ConfigurationProperty> {
    return firstValueFrom(this.configurationService.findByPropertyName('dspace.ui.url')
      .pipe(
        getFirstCompletedRemoteData(),
        map((rd: RemoteData<ConfigurationProperty>) => rd.hasSucceeded ? rd.payload : undefined),
      ));
  }

  async assignBaseUrl() {
    this.baseUrl = await this.getBaseUrl()
      .then((baseUrlResponse: ConfigurationProperty) => {
        return baseUrlResponse?.values?.[0];
      });
  }

  redirectToSearch(searchValue: string) {
    void this.router.navigateByUrl('/search?query=' + searchValue);
  }

  redirectToBrowseByField(field: string) {
    void this.router.navigateByUrl('/browse/' + field);
  }

  /**
   * If the text is longer than MAX_TRUNCATE_LENGTH characters, replace the characters after
   * the MAX_TRUNCATE_LENGTHth index with '...' This method is used to truncate
   * the text in the `authors/subjects/languages` browsing section. We do not want
   * to display the full text of the author/subject/language, but only
   * the first MAX_TRUNCATE_LENGTH characters because it overflows to the next line.
   *
   * @param text
   * @private
   */
  private truncateText(text: string): string {
    if (text.length > MAX_TRUNCATE_LENGTH) {
      // Replace characters after the MAX_TRUNCATE_LENGTHth index with '...'
      return text.substring(0, MAX_TRUNCATE_LENGTH) + '...';
    } else {
      return text; // Return the original string if it's not longer than MAX_TRUNCATE_LENGTH characters
    }
  }
}

/**
 * Object for redirecting to the `authors/subjects/languages`
 */
// tslint:disable-next-line:max-classes-per-file
class FastSearchLink {
  name: string;
  occurrences: string;
  url: string;
}
