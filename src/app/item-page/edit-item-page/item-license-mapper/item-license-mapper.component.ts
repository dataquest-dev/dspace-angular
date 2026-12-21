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
} from 'rxjs';
import {
  map,
  switchMap,
  take,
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
import {
  getFirstCompletedRemoteData,
  getFirstSucceededRemoteListPayload,
} from '../../../core/shared/operators';
import { isNull } from '../../../shared/empty.util';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import { getItemPageRoute } from '../../item-page-routing-paths';

@Component({
  imports: [
    AsyncPipe,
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

    this.clarinLicenseService.findAll(options, false)
      .pipe(
        getFirstSucceededRemoteListPayload(),
      ).subscribe((licenses) => {
        this.allLicenses.next(licenses);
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

    // Create request options - add license name to search params
    const options = {
      searchParams: [
        new RequestParam('name', licenseName),
      ],
    };


    // Fetch license by name and set it to currentLicense
    this.clarinLicenseService.searchBy('byName', options, false)
      .pipe(
        getFirstCompletedRemoteData(),
        switchMap((clList: RemoteData<PaginatedList<ClarinLicense>>) => clList?.payload?.page),
      ).subscribe((license) => {
        this.currentLicense.next(license);
      });
  }

  removeLicense() {
    this.selectedLicenseId = null;
    this.currentLicense.next(null);
  }

  /**
   * Update item's metadata and bitstream with new license and show notification on success/failure.
   */
  updateLicense() {
    if (isNull(this.currentLicense.value) && isNull(this.selectedLicenseId)) {
      // Update bitstream license with none license - just detach license. `-1` is a special value for no license.
      this.sendUpdateRequest(-1);
    } else {
      // Update bitstream license with new license - detach old license and attach a new license.
      this.sendUpdateRequest(this.selectedLicenseId);
    }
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
    this.requestService.send(putRequest);

    // Process response. The cached item still has the old license metadata, so mark it as stale.
    const response = this.rdbService.buildFromRequestUUIDAndAwait<Item>(requestId, () => this.itemRD$.pipe(
      switchMap((itemRD) => this.itemService.invalidateByHref(itemRD.payload._links.self.href)),
    ));
    response
      .pipe(getFirstCompletedRemoteData())
      .subscribe((responseRD$: RemoteData<Item>) => {
        if (hasFailed(responseRD$.state)) {
          this.notificationsService.error(null, this.translateService.instant('item.edit.license.update.error'));
          return;
        }
        // Update current license after successfully request
        this.currentLicense.next(this.allLicenses.value.find(
          (license) => String(license.id) === String(licenseId)));
        this.notificationsService.success(null, this.translateService.instant('item.edit.license.update.success'));
      });
  }
}
