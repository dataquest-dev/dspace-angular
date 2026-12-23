import {
  NO_ERRORS_SCHEMA,
  PLATFORM_ID,
  Provider,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  provideRouter,
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
  delay,
  NEVER,
  of,
} from 'rxjs';

import { ConfigurationDataService } from '../core/data/configuration-data.service';
import { ItemDataService } from '../core/data/item-data.service';
import { SiteDataService } from '../core/data/site-data.service';
import { HALEndpointService } from '../core/shared/hal-endpoint.service';
import { Item } from '../core/shared/item.model';
import { SearchService } from '../core/shared/search/search.service';
import { UsageReportDataService } from '../core/statistics/usage-report-data.service';
import { ClarinItemBoxViewComponent } from '../shared/clarin-item-box-view/clarin-item-box-view.component';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject$,
} from '../shared/remote-data.utils';
import { RSSComponent } from '../shared/rss-feed/rss.component';
import { ThemedSearchFormComponent } from '../shared/search-form/themed-search-form.component';
import { HomePageComponent } from './home-page.component';

describe('HomePageComponent', () => {
  let component: HomePageComponent;
  let fixture: ComponentFixture<HomePageComponent>;

  async function setup(platformId: string, providers: Provider[]) {
    await TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), HomePageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data: of({ site: { uuid: 'site-uuid' } }) } },
        { provide: SiteDataService, useValue: {} },
        { provide: ItemDataService, useValue: {} },
        { provide: PLATFORM_ID, useValue: platformId },
        ...providers,
      ],
    })
      .overrideComponent(HomePageComponent, {
        remove: { imports: [ClarinItemBoxViewComponent, RSSComponent, ThemedSearchFormComponent] },
        add: { schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(HomePageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function minHeight(selector: string): number {
    return parseFloat(getComputedStyle(fixture.nativeElement.querySelector(selector)).minHeight) || 0;
  }

  describe('on the server', () => {
    const newItems = ['new-1', 'new-2', 'new-3'].map((uuid) => Object.assign(new Item(), { uuid }));
    let itemService: jasmine.SpyObj<ItemDataService>;

    beforeEach(async () => {
      itemService = jasmine.createSpyObj('ItemDataService', ['findById']);
      // The first item answers last, the second one cannot be loaded
      itemService.findById.and.callFake((uuid: string) => uuid === 'top-2' ? createFailedRemoteDataObject$() :
        createSuccessfulRemoteDataObject$(Object.assign(new Item(), { uuid })).pipe(delay(uuid === 'top-1' ? 20 : 0)));
      await setup('server', [
        { provide: ItemDataService, useValue: itemService },
        {
          provide: SearchService, useValue: {
            getSearchLink: () => '/search',
            search: () => createSuccessfulRemoteDataObject$({ page: newItems.map((indexableObject) => ({ indexableObject })) }),
            getFacetValuesFor: ({ name }) => createSuccessfulRemoteDataObject$({
              page: [{ value: name, count: 1, _links: { search: { href: `http://internal-rest/discover/search/objects?f.${name}=1` } } }],
            }),
          },
        },
        { provide: HALEndpointService, useValue: { getRootHref: () => 'http://rest' } },
        { provide: ConfigurationDataService, useValue: { findByPropertyName: () => createSuccessfulRemoteDataObject$({ values: ['http://ui'] }) } },
        {
          provide: UsageReportDataService, useValue: {
            searchStatistics: () => of([{ points: ['top-1', 'top-2', 'top-3', 'top-4'].map((id) => ({ id })) }]),
          },
        },
      ]);
      await fixture.whenStable();
      fixture.detectChanges();
    });

    it('should render the new items, the most viewed items and the quick links', () => {
      expect(fixture.nativeElement.querySelectorAll('.new-items ds-clarin-item-box-view').length).toBe(3);
      expect(fixture.nativeElement.querySelectorAll('ds-clarin-item-box-view').length).toBe(5);
      const links = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('.fast-search-links span > a'));
      expect(links.map((link) => link.getAttribute('href')))
        .toEqual(['author', 'subjectFirstValue', 'language'].map((name) => `http://ui/search?f.${name}=1`));
    });

    it('should keep the most viewed items in the order of the usage report and skip those that cannot be loaded', () => {
      expect(component.topItems$.value.map((item) => item.uuid)).toEqual(['top-1', 'top-3']);
      // No `false` for the cache: the browser reuses what the server has loaded
      expect(itemService.findById.calls.allArgs()).toEqual([['top-1'], ['top-2'], ['top-3']]);
    });
  });

  describe('in the browser, while the requests are running', () => {
    beforeEach(async () => {
      await setup('browser', [
        { provide: SearchService, useValue: { getSearchLink: () => '/search', search: () => NEVER } },
        { provide: HALEndpointService, useValue: { getRootHref: () => 'http://rest' } },
        { provide: ConfigurationDataService, useValue: { findByPropertyName: () => NEVER } },
        { provide: UsageReportDataService, useValue: { searchStatistics: () => NEVER } },
      ]);
    });

    it('should keep space for the boxes', () => {
      expect(minHeight('.fast-search-links')).toBeGreaterThan(0);
      expect(minHeight('.new-items')).toBeGreaterThan(0);
    });
  });

  describe('in the browser', () => {
    beforeEach(async () => {
      await setup('browser', [
        {
          provide: SearchService, useValue: {
            getSearchLink: () => '/search',
            search: () => createFailedRemoteDataObject$(),
            getFacetValuesFor: () => createFailedRemoteDataObject$(),
          },
        },
        { provide: HALEndpointService, useValue: { getRootHref: () => 'http://rest' } },
        { provide: ConfigurationDataService, useValue: { findByPropertyName: () => createSuccessfulRemoteDataObject$({ values: ['http://ui'] }) } },
        { provide: UsageReportDataService, useValue: { searchStatistics: () => of([]) } },
      ]);
    });

    it('should drop that space when the requests fail', async () => {
      await fixture.whenStable();
      fixture.detectChanges();
      expect(component.loading.size).toBe(0);
      expect(minHeight('.fast-search-links')).toBe(0);
      expect(minHeight('.new-items')).toBe(0);
    });
  });

  describe('in the browser, when the UI url cannot be loaded', () => {
    beforeEach(async () => {
      await setup('browser', [
        {
          provide: SearchService, useValue: {
            getSearchLink: () => '/search',
            search: () => createFailedRemoteDataObject$(),
            getFacetValuesFor: () => createFailedRemoteDataObject$(),
          },
        },
        { provide: HALEndpointService, useValue: { getRootHref: () => 'http://rest' } },
        { provide: ConfigurationDataService, useValue: { findByPropertyName: () => createFailedRemoteDataObject$() } },
        { provide: UsageReportDataService, useValue: { searchStatistics: () => of([]) } },
      ]);
    });

    it('should drop the space of the fast search boxes', async () => {
      await fixture.whenStable();
      fixture.detectChanges();
      expect(component.loading.size).toBe(0);
      expect(minHeight('.fast-search-links')).toBe(0);
    });
  });
});
