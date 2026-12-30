import { AsyncPipe } from '@angular/common';
import {
  Component,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActivatedRoute,
  Router,
  RouterLink,
} from '@angular/router';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import {
  BehaviorSubject,
  Observable,
  Subscription,
} from 'rxjs';
import {
  finalize,
  map,
  switchMap,
  take,
  tap,
} from 'rxjs/operators';

import {
  getLicensesManageTablePath,
  getLicensesModulePath,
} from '../../../app-routing-paths';
import { RemoteDataBuildService } from '../../../core/cache/builders/remote-data-build.service';
import { RequestParam } from '../../../core/cache/models/request-param.model';
import { ClarinLicenseDataService } from '../../../core/data/clarin/clarin-license-data.service';
import {
  FindListOptions,
  MAX_PAGE_SIZE,
} from '../../../core/data/find-list-options.model';
import { ItemDataService } from '../../../core/data/item-data.service';
import { PaginatedList } from '../../../core/data/paginated-list.model';
import { RemoteData } from '../../../core/data/remote-data';
import { PutRequest } from '../../../core/data/request.models';
import { RequestService } from '../../../core/data/request.service';
import { hasFailed } from '../../../core/data/request-entry-state.model';
import { ClarinLicense } from '../../../core/shared/clarin/clarin-license.model';
import { HALEndpointService } from '../../../core/shared/hal-endpoint.service';
import { Item } from '../../../core/shared/item.model';
import { getFirstCompletedRemoteData } from '../../../core/shared/operators';
import { BtnDisabledDirective } from '../../../shared/btn-disabled.directive';
import { isEmpty } from '../../../shared/empty.util';
import { ErrorComponent } from '../../../shared/error/error.component';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import { getItemPageRoute } from '../../item-page-routing-paths';

@Component({
  imports: [
    AsyncPipe,
    BtnDisabledDirective,
    ErrorComponent,
    FormsModule,
    RouterLink,
    TranslateModule,
  ],
  selector: 'ds-item-license-mapper',
  templateUrl: './item-license-mapper.component.html',
  styleUrls: ['./item-license-mapper.component.scss'],
})
export class ItemLicenseMapperComponent implements OnInit {
  // Import methods for resolving the `license/manage-table` path
  protected readonly getLicensesModulePath = getLicensesModulePath;
  protected readonly getLicensesManageTablePath = getLicensesManageTablePath;

  /**
   * The current license of the item. It is automatically updated when the item's license is changed and successfully
   * updated.
   */
  currentLicense: BehaviorSubject<ClarinLicense> = new BehaviorSubject(null);

  /**
   * All licenses available in the system.
   */
  allLicenses: BehaviorSubject<ClarinLicense[]> = new BehaviorSubject<ClarinLicense[]>([]);

  /**
   * The selected license id to attach to the item.
   */
  selectedLicenseId: number = null;

  /**
   * If the user removed the current license and the change is not saved yet.
   */
  licenseRemoved = false;

  /**
   * If the current license could not be loaded.
   */
  currentLicenseFailed = new BehaviorSubject<boolean>(false);

  /**
   * If the list of all licenses could not be loaded.
   */
  allLicensesFailed = new BehaviorSubject<boolean>(false);

  /**
   * The loading of the current license. A later change of the license cancels it.
   */
  private currentLicenseSub: Subscription;

  /**
   * The loading of all licenses. A later one cancels it.
   */
  private allLicensesSub: Subscription;

  /**
   * If the server has not answered to the update yet. The license can not be changed again until then.
   */
  isUpdating = new BehaviorSubject<boolean>(false);

  /**
   * The current item UUID.
   */
  currentItemUUID: string;

  constructor(private route: ActivatedRoute,
              private router: Router,
              private clarinLicenseService: ClarinLicenseDataService,
              private halService: HALEndpointService,
              private requestService: RequestService,
              private itemService: ItemDataService,
              private rdbService: RemoteDataBuildService,
              private translateService: TranslateService,
              private notificationsService: NotificationsService) {
  }

  /**
   * The item to attach/detach a license to
   */
  itemRD$: Observable<RemoteData<Item>>;
  ngOnInit(): void {
    this.itemRD$ = this.route.parent.data.pipe(
      take(1),
      map((data) => data.dso),
    );

    this.itemRD$.pipe(
      take(1))
      .subscribe((itemRD) => {
        this.currentItemUUID = itemRD.payload.uuid;
      });

    this.loadCurrentLicense();
    this.loadAllLicenses();
  }

  /**
   * Load all licenses from the server and set them to allLicenses.
   * @private
   */
  private loadAllLicenses() {
    const options = new FindListOptions();
    options.currentPage = 0;
    // Load all licenses
    options.elementsPerPage = MAX_PAGE_SIZE;

    this.allLicensesSub?.unsubscribe();
    this.allLicensesSub = this.clarinLicenseService.findAll(options, false)
      .pipe(
        getFirstCompletedRemoteData(),
      ).subscribe((licensesRD) => {
        this.allLicensesFailed.next(licensesRD.hasFailed);
        if (licensesRD.hasSucceeded) {
          this.allLicenses.next(licensesRD.payload.page);
        }
      });
  }

  /**
     * Load current license from item metadata and set it to currentLicense.
     */
  private loadCurrentLicense() {
    let licenseName: string;

    // Fetch Item's license
    this.itemRD$.subscribe((itemRD) => {
      licenseName = itemRD.payload.firstMetadataValue('dc.rights');
    });

    if (isEmpty(licenseName)) {
      return;
    }

    // Create request options - add license name to search params
    const options = {
      searchParams: [
        new RequestParam('name', licenseName),
      ],
    };


    // Fetch license by name and set it to currentLicense
    this.currentLicenseSub = this.clarinLicenseService.searchBy('byName', options, false)
      .pipe(
        getFirstCompletedRemoteData(),
        tap((clList: RemoteData<PaginatedList<ClarinLicense>>) => this.currentLicenseFailed.next(clList.hasFailed)),
        switchMap((clList: RemoteData<PaginatedList<ClarinLicense>>) => clList?.payload?.page ?? []),
      ).subscribe((license) => {
        this.currentLicense.next(license);
      });
  }

  /**
   * Remove the current license from the page. The item is changed by the update.
   */
  removeLicense() {
    this.currentLicenseSub?.unsubscribe();
    this.licenseRemoved = true;
    this.selectedLicenseId = null;
    this.currentLicense.next(null);
  }

  /**
   * If the user selected a new license or removed the current one.
   */
  hasChange(): boolean {
    return this.selectedLicenseId !== null || this.licenseRemoved;
  }

  /**
   * Update item's metadata and bitstream with new license and show notification on success/failure.
   */
  updateLicense() {
    if (!this.hasChange() || this.isUpdating.value) {
      return;
    }
    // Attach the selected license, or only detach the current one. `-1` is a special value for no license.
    this.sendUpdateRequest(this.selectedLicenseId ?? -1);
  }

  /**
   * Show the license which was attached to the item. It is loaded by its id, because the page rendered on the server
   * offers the licenses before the browser has loaded them.
   * @param licenseId `-1` when the license was only detached
   */
  private showLicense(licenseId) {
    this.currentLicenseSub?.unsubscribe();
    if (licenseId === -1) {
      this.currentLicense.next(null);
      this.currentLicenseFailed.next(false);
      return;
    }
    this.currentLicenseSub = this.clarinLicenseService.findById(String(licenseId))
      .pipe(getFirstCompletedRemoteData())
      .subscribe((licenseRD: RemoteData<ClarinLicense>) => {
        this.currentLicense.next(licenseRD.payload);
        this.currentLicenseFailed.next(licenseRD.hasFailed);
      });
  }

  /**
   * Redirect to Item Page
   */
  return() {
    this.itemRD$.subscribe((itemRD) => {
      const itemUrl = getItemPageRoute(itemRD.payload);
      void this.router.navigateByUrl(itemUrl);
    });
  }

  /**
   * Send PUT request to update item's license. Show notification on success/failure.
   * @param licenseId
   * @private
   */
  private sendUpdateRequest(licenseId) {
    // Compose URL: /core/items/{itemUUID}/bundles?licenseID={licenseID}
    const url = this.halService.getRootHref() + '/core/items/' + this.currentItemUUID + '/bundles?licenseID=' + licenseId;
    const requestId = this.requestService.generateRequestId();
    const putRequest = new PutRequest(requestId, url);
    // call put request
    this.isUpdating.next(true);
    this.requestService.send(putRequest);

    // Process response. The cached item still has the old license metadata, so mark it as stale.
    const response = this.rdbService.buildFromRequestUUIDAndAwait<Item>(requestId, () => this.itemRD$.pipe(
      switchMap((itemRD) => this.itemService.invalidateByHref(itemRD.payload._links.self.href)),
    ));
    response
      .pipe(
        getFirstCompletedRemoteData(),
        finalize(() => this.isUpdating.next(false)),
      )
      .subscribe((responseRD$: RemoteData<Item>) => {
        if (hasFailed(responseRD$.state)) {
          this.notificationsService.error(null, this.translateService.instant('item.edit.license.update.error'));
          // The selected license may not exist anymore
          this.loadAllLicenses();
          return;
        }
        // Update current license after successfully request
        this.licenseRemoved = false;
        this.selectedLicenseId = null;
        this.showLicense(licenseId);
        this.notificationsService.success(null, this.translateService.instant('item.edit.license.update.success'));
      });
  }
}
