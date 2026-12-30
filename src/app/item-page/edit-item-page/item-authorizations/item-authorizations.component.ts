import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NgbCollapseModule } from '@ng-bootstrap/ng-bootstrap';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import isEqual from 'lodash/isEqual';
import {
  BehaviorSubject,
  combineLatest,
  Observable,
  of,
  Subscription,
} from 'rxjs';
import {
  catchError,
  defaultIfEmpty,
  filter,
  map,
  mergeMap,
  shareReplay,
  take,
  tap,
} from 'rxjs/operators';

import { DSONameService } from '../../../core/breadcrumbs/dso-name.service';
import { LinkService } from '../../../core/cache/builders/link.service';
import { BitstreamDataService } from '../../../core/data/bitstream-data.service';
import {
  buildPaginatedList,
  PaginatedList,
} from '../../../core/data/paginated-list.model';
import { RemoteData } from '../../../core/data/remote-data';
import { Bitstream } from '../../../core/shared/bitstream.model';
import { Bundle } from '../../../core/shared/bundle.model';
import { Item } from '../../../core/shared/item.model';
import {
  getFirstCompletedRemoteData,
  getFirstSucceededRemoteDataWithNotEmptyPayload,
} from '../../../core/shared/operators';
import { AlertComponent } from '../../../shared/alert/alert.component';
import { AlertType } from '../../../shared/alert/alert-type';
import {
  hasNoValue,
  hasValue,
  isNotEmpty,
} from '../../../shared/empty.util';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import { ResourcePoliciesComponent } from '../../../shared/resource-policies/resource-policies.component';
import { followLink } from '../../../shared/utils/follow-link-config.model';

/**
 * Interface for a bundle's bitstream map entry
 */
interface BundleBitstreamsMapEntry {
  id: string;
  bitstreams: Observable<PaginatedList<Bitstream>>;
}

@Component({
  selector: 'ds-item-authorizations',
  templateUrl: './item-authorizations.component.html',
  styleUrls: ['./item-authorizations.component.scss'],
  imports: [
    AlertComponent,
    AsyncPipe,
    NgbCollapseModule,
    ResourcePoliciesComponent,
    TranslateModule,
  ],
})
/**
 * Component that handles the item Authorizations
 */
export class ItemAuthorizationsComponent implements OnInit, OnDestroy {

  /**
   * A map that contains all bitstream of the item's bundles
   * @type {Observable<Map<string, Observable<PaginatedList<Bitstream>>>>}
   */
  public bundleBitstreamsMap: Map<string, BitstreamMapValue> = new Map<string, BitstreamMapValue>();

  /**
   * The list of all bundles for the item
   * @type {Observable<PaginatedList<Bundle>>}
   */
  bundles$: BehaviorSubject<Bundle[]> = new BehaviorSubject<Bundle[]>([]);

  /**
   * The target editing item
   * @type {Observable<Item>}
   */
  item$: Observable<Item>;

  /**
   * Array to track all subscriptions and unsubscribe them onDestroy
   * @type {Array}
   */
  private subs: Subscription[] = [];

  /**
   * The size of the bundles to be loaded on demand
   * @type {number}
   */
  bundlesPerPage = 6;

  /**
   * The number of current page
   * @type {number}
   */
  bundlesPageSize = 1;

  /**
   * The flag to show or not the 'Load more' button
   * based on the condition if all the bundles are loaded or not
   * @type {boolean}
   */
  allBundlesLoaded = false;

  /**
   * Initial size of loaded bitstreams
   * The size of incrementation used in bitstream pagination
   */
  bitstreamSize = 4;

  itemName$: Observable<string>;

  readonly AlertType = AlertType;

  constructor(
    protected linkService: LinkService,
    protected bitstreamDataService: BitstreamDataService,
    protected route: ActivatedRoute,
    public nameService: DSONameService,
    protected changeDetectorRef: ChangeDetectorRef,
    protected notificationsService: NotificationsService,
    protected translateService: TranslateService,
  ) {
  }

  /**
   * Initialize the component, setting up the bundle and bitstream within the item
   */
  ngOnInit(): void {
    this.getBundlesPerItem();
    this.itemName$ = this.getItemName();
  }

  /**
   * Return the item's name
   */
  private getItemName(): Observable<string> {
    return this.item$.pipe(
      map((item: Item) => this.nameService.getName(item)),
    );
  }

  /**
   * Get all bundles per item
   * and all the bitstreams per bundle
   * @param page number of current page
   */
  getBundlesPerItem(page: number = 1) {
    this.item$ = this.route.data.pipe(
      map((data) => data.dso),
      getFirstSucceededRemoteDataWithNotEmptyPayload(),
      map((item: Item) => this.linkService.resolveLink(
        item,
        followLink('bundles', { findListOptions: { currentPage : page, elementsPerPage: this.bundlesPerPage } },
          // not embedded, the cache would take the first page for all files of the bundle
          followLink('bitstreams', { findListOptions: { elementsPerPage: this.bitstreamSize }, shouldEmbed: false })),
      )),
    ) as Observable<Item>;

    const bundles$: Observable<PaginatedList<Bundle>> =  this.item$.pipe(
      filter((item: Item) => isNotEmpty(item.bundles)),
      mergeMap((item: Item) => item.bundles),
      getFirstSucceededRemoteDataWithNotEmptyPayload(),
      catchError((error: unknown) => {
        console.error(error);
        return of(buildPaginatedList(null, []));
      }),
    );

    this.subs.push(
      bundles$.pipe(
        take(1),
        map((list: PaginatedList<Bundle>) => list.page),
      ).subscribe((bundles: Bundle[]) => {
        if (isEqual(bundles.length,0) || bundles.length < this.bundlesPerPage) {
          this.allBundlesLoaded = true;
        }
        if (isEqual(page, 1)) {
          this.bundles$.next(bundles);
        } else {
          this.bundles$.next(this.bundles$.getValue().concat(bundles));
        }
      }),
      bundles$.pipe(
        take(1),
        mergeMap((list: PaginatedList<Bundle>) => list.page),
        map((bundle: Bundle) => ({ id: bundle.id, bitstreams: this.getBundleBitstreams(bundle) })),
      ).subscribe((entry: BundleBitstreamsMapEntry) => {
        const bitstreamMapValues: BitstreamMapValue = {
          isCollapsed: true,
          allBitstreamsLoaded: false,
          bitstreams: null,
          bitstreamsShown: this.bitstreamSize,
        };
        bitstreamMapValues.bitstreams = entry.bitstreams.pipe(
          defaultIfEmpty(null),
          map((b: PaginatedList<Bitstream>) => {
            if (hasNoValue(b)) {
              // the server failed, `Load more` asks for the first page again
              bitstreamMapValues.bitstreamsShown = 0;
              return [];
            }
            bitstreamMapValues.allBitstreamsLoaded = b.totalElements <= this.bitstreamSize;
            return b.page;
          }),
          // the files are shown and used again by `Load more`, without a new request
          shareReplay({ bufferSize: 1, refCount: false }),
        );
        this.bundleBitstreamsMap.set(entry.id, bitstreamMapValues);
      }),
    );
  }

  /**
   * Return all bundle's bitstreams
   *
   * @return an observable that emits all item's bundles
   */
  private getBundleBitstreams(bundle: Bundle): Observable<PaginatedList<Bitstream>> {
    return this.getFiles(bundle.bitstreams).pipe(
      catchError((error: unknown) => {
        console.error(error);
        return of(buildPaginatedList(null, []));
      }),
    );
  }

  /**
   * Return the files from the answer of the server, show an error when the server failed
   */
  private getFiles(answer$: Observable<RemoteData<PaginatedList<Bitstream>>>): Observable<PaginatedList<Bitstream>> {
    return answer$.pipe(
      getFirstCompletedRemoteData(),
      tap((answer: RemoteData<PaginatedList<Bitstream>>) => {
        if (answer.hasFailed) {
          this.notificationsService.error(
            this.translateService.instant('item.edit.authorizations.notifications.files.failed.title'), answer.errorMessage);
        }
      }),
      filter((answer: RemoteData<PaginatedList<Bitstream>>) => answer.hasSucceeded),
      map((answer: RemoteData<PaginatedList<Bitstream>>) => answer.payload),
    );
  }

  /**
   * Changes the collapsible state of the area that contains the bitstream list
   * @param bundleId Id of bundle responsible for the requested bitstreams
   */
  collapseArea(bundleId: string) {
    this.bundleBitstreamsMap.get(bundleId).isCollapsed = !this.bundleBitstreamsMap.get(bundleId).isCollapsed;
  }

  /**
   * Loads as much bundles as initial value of bundleSize to be displayed
   */
  onBundleLoad(){
    this.bundlesPageSize ++;
    this.getBundlesPerItem(this.bundlesPageSize);
  }

  /**
   * Loads the next page of bitstreams of the given bundle,
   * the size of the page is this.bitstreamSize.
   * @param bundle parent of bitstreams that are requested to be shown
   * @returns Subscription
   */
  onBitstreamsLoad(bundle: Bundle) {
    const { bitstreams, bitstreamsShown } = this.bundleBitstreamsMap.get(bundle.id);
    // not from the cache, it keeps also a failed answer
    const nextBitstreams = this.getFiles(this.bitstreamDataService.findAllByBundle(bundle, {
      currentPage: bitstreamsShown / this.bitstreamSize + 1,
      elementsPerPage: this.bitstreamSize,
    }, false));

    return combineLatest([bitstreams, nextBitstreams]).subscribe(([existing, next]) => {
      this.bundleBitstreamsMap.set(bundle.id, {
        bitstreams: of([...existing, ...next.page]),
        isCollapsed: this.bundleBitstreamsMap.get(bundle.id).isCollapsed,
        allBitstreamsLoaded: next.totalElements <= bitstreamsShown + this.bitstreamSize,
        bitstreamsShown: bitstreamsShown + this.bitstreamSize,
      });
      // The edit item page is OnPush
      this.changeDetectorRef.markForCheck();
    });
  }

  /**
   * Unsubscribe from all subscriptions
   */
  ngOnDestroy(): void {
    this.subs
      .filter((subscription) => hasValue(subscription))
      .forEach((subscription) => subscription.unsubscribe());
  }
}

export interface BitstreamMapValue {
  bitstreams: Observable<Bitstream[]>;
  isCollapsed: boolean;
  allBitstreamsLoaded: boolean;
  bitstreamsShown: number;
}
