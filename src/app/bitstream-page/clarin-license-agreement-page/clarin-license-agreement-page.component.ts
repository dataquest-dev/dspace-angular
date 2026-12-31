import { AsyncPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  Component,
  inject,
  Input,
  OnInit,
} from '@angular/core';
import {
  Navigation,
  Router,
} from '@angular/router';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import cloneDeep from 'lodash/cloneDeep';
import isEqual from 'lodash/isEqual';
import {
  BehaviorSubject,
  firstValueFrom,
  Observable,
  of,
} from 'rxjs';
import {
  filter,
  switchMap,
  take,
} from 'rxjs/operators';
import { hasFailed } from 'src/app/core/data/request-entry-state.model';

import { AuthService } from '../../core/auth/auth.service';
import { RemoteDataBuildService } from '../../core/cache/builders/remote-data-build.service';
import { RequestParam } from '../../core/cache/models/request-param.model';
import { BundleDataService } from '../../core/data/bundle-data.service';
import { ClarinLicenseResourceMappingService } from '../../core/data/clarin/clarin-license-resource-mapping-data.service';
import { ClarinUserMetadataDataService } from '../../core/data/clarin/clarin-user-metadata.service';
import { ClarinUserRegistrationDataService } from '../../core/data/clarin/clarin-user-registration.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { FindListOptions } from '../../core/data/find-list-options.model';
import { ItemDataService } from '../../core/data/item-data.service';
import {
  buildPaginatedList,
  PaginatedList,
} from '../../core/data/paginated-list.model';
import { RemoteData } from '../../core/data/remote-data';
import {
  GetRequest,
  PostRequest,
} from '../../core/data/request.models';
import { RequestService } from '../../core/data/request.service';
import { HttpOptions } from '../../core/dspace-rest/dspace-rest.service';
import { EPerson } from '../../core/eperson/models/eperson.model';
import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { ClarinLicense } from '../../core/shared/clarin/clarin-license.model';
import { ClarinLicenseRequiredInfo } from '../../core/shared/clarin/clarin-license.resource-type';
import { ClarinLicenseResourceMapping } from '../../core/shared/clarin/clarin-license-resource-mapping.model';
import { ClarinUserMetadata } from '../../core/shared/clarin/clarin-user-metadata.model';
import { CLARIN_USER_METADATA_MANAGE } from '../../core/shared/clarin/clarin-user-metadata.resource-type';
import { ClarinUserRegistration } from '../../core/shared/clarin/clarin-user-registration.model';
import { ConfigurationProperty } from '../../core/shared/configuration-property.model';
import { FileService } from '../../core/shared/file.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import {
  getFirstCompletedRemoteData,
  getFirstSucceededRemoteListPayload,
} from '../../core/shared/operators';
import { getItemPageRoute } from '../../item-page/item-page-routing-paths';
import { HELP_DESK_PROPERTY } from '../../item-page/tombstone/tombstone.constants';
import { BtnDisabledDirective } from '../../shared/btn-disabled.directive';
import {
  hasValue,
  isEmpty,
  isNotEmpty,
} from '../../shared/empty.util';
import { HtmlContentService } from '../../shared/html-content.service';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import { ClarinSafeHtmlPipe } from '../../shared/utils/clarin-safehtml.pipe';
import { followLink } from '../../shared/utils/follow-link-config.model';
import { VarDirective } from '../../shared/utils/var.directive';
import { MatomoService } from '../../statistics/matomo.service';
import { DownloadReturnService } from '../download-return.service';

/**
 * The component shows the user's filled in user metadata and the user can fill in other required user metadata.
 * The user must to approve his user metadata to download the bitstream.
 */
@Component({
  imports: [
    AsyncPipe,
    BtnDisabledDirective,
    ClarinSafeHtmlPipe,
    TranslateModule,
    VarDirective,
  ],
  selector: 'ds-clarin-license-agreement-page',
  templateUrl: './clarin-license-agreement-page.component.html',
  styleUrls: ['./clarin-license-agreement-page.component.scss'],
})
export class ClarinLicenseAgreementPageComponent implements OnInit {

  @Input()
  bitstream$: Observable<Bitstream>;

  /**
   * The request-a-copy access token of the download page. It goes with the download and with the e-mailed link.
   */
  @Input()
  accessToken: string;

  /**
   * The user IP Address which is loaded from `http://api.ipify.org/?format=json`
   */
  ipAddress$: BehaviorSubject<string> = new BehaviorSubject<string>(null);

  /**
   * The item where is the bitstream attached to.
   */
  item$: BehaviorSubject<Item> = new BehaviorSubject<Item>(null);

  /**
   * The object where are stored the user's e-mail and organization data.
   */
  userRegistration$: BehaviorSubject<ClarinUserRegistration> = new BehaviorSubject<ClarinUserRegistration>(null);

  /**
   * The object where are stored the user's metadata.
   */
  userMetadata$: BehaviorSubject<PaginatedList<ClarinUserMetadata>> = new BehaviorSubject<PaginatedList<ClarinUserMetadata>>(null);

  /**
   * By resourceMapping get the ClarinLicense object.
   */
  resourceMapping$: BehaviorSubject<ClarinLicenseResourceMapping> = new BehaviorSubject<ClarinLicenseResourceMapping>(null);

  /**
   * The Clarin License which is attached to the bitstream.
   */
  clarinLicense$: BehaviorSubject<ClarinLicense> = new BehaviorSubject<ClarinLicense>(null);

  /**
   * The current user object.
   */
  currentUser$: BehaviorSubject<EPerson> = new BehaviorSubject<EPerson>(null);

  /**
   * Required info for downloading the bitstream.
   */
  requiredInfo$: BehaviorSubject<ClarinLicenseRequiredInfo[]> = new BehaviorSubject<ClarinLicenseRequiredInfo[]>(null);

  /**
   * Errors which occurs by loading the data for the user approval.
   */
  error$: BehaviorSubject<string[]> = new BehaviorSubject<string[]>([]);

  /**
   * The mail for the help desk is loaded from the server.
   */
  helpDesk$: Observable<RemoteData<ConfigurationProperty>>;

  /**
   * The Seznam dataset license content. It is shown directly in this approval page.
   */
  LICENSE_NAME_SEZNAM = 'Seznam Dataset Licence';

  /**
   * The path to the Seznam dataset license content.
   */
  LICENSE_PATH_SEZNAM_CZ = 'szn-dataset-licence.html';

  /**
   * The list of metadata keys that are optional and do not require user input.
   */
  OPTIONAL_METADATA_KEYS = ['ORGANIZATION'];

  /**
   * The content of the Seznam dataset license. Fetch from the static file.
   */
  licenseContentSeznam: BehaviorSubject<string> = new BehaviorSubject<string>('');

  /**
   * Indicates when the submission is in progress and resets after completion
   */
  isLoading: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  private matomoService = inject(MatomoService);
  private downloadReturnService = inject(DownloadReturnService);

  constructor(
    protected clarinLicenseResourceMappingService: ClarinLicenseResourceMappingService,
    protected configurationDataService: ConfigurationDataService,
    protected bundleService: BundleDataService,
    protected userRegistrationService: ClarinUserRegistrationDataService,
    protected notificationService: NotificationsService,
    protected translateService: TranslateService,
    protected itemService: ItemDataService,
    protected auth: AuthService,
    protected http: HttpClient,
    protected router: Router,
    protected halService: HALEndpointService,
    protected rdbService: RemoteDataBuildService,
    private hardRedirectService: HardRedirectService,
    private requestService: RequestService,
    private clarinUserMetadataDataService: ClarinUserMetadataDataService,
    private htmlContentService: HtmlContentService,
    protected fileService: FileService,
    protected notificationsService: NotificationsService) { }

  ngOnInit(): void {
    // Load CurrentItem by bitstreamID to show itemHandle
    this.loadCurrentItem();
    // Load helpDeskEmail from configuration property - BE
    this.loadHelpDeskEmail();
    // Load IPAddress by API to show user IP Address
    this.loadIPAddress();
    // Load License Resource Mapping by bitstreamId and load Clarin License from it
    this.loadResourceMappingAndClarinLicense();
    // Load current user
    this.loadCurrentUser();

    if (isEmpty(this.currentUser$?.value)) {
      // The user is not signed in
      return;
    }

    // The user is signed in and has record in the userRegistration
    // Load userRegistration and userMetadata from userRegistration repository
    this.loadUserRegistrationAndUserMetadata();

    // Load the Seznam dataset license content
    this.loadLicenseContentSeznam();
  }

  /**
   * Load the content for the special license. This content is shown directly in this approval page.
   */
  loadLicenseContentSeznam() {
    this.item$.subscribe((item) => {
      if (item?.firstMetadataValue('dc.rights') === this.LICENSE_NAME_SEZNAM) {
        this.htmlContentService.getHmtlContentByPathAndLocale(this.LICENSE_PATH_SEZNAM_CZ).then(content => {
          this.licenseContentSeznam.next(content);
        });
      }
    });
  }

  public accept() {
    // Check if were filled in every required info
    if (!this.checkFilledInRequiredInfo()) {
      this.notificationService.error(
        this.translateService.instant('clarin.license.agreement.notification.error.required.info'));
      return;
    }

    this.isLoading.next(true);

    const navigation = this.downloadReturnService.getNavigation();
    const requestId = this.requestService.generateRequestId();
    // Response type must be `text` because it throws response as error byd status code is 200 (Success).
    const requestOptions: HttpOptions = Object.create({
      responseType: 'text',
    });

    // `/core/clarinusermetadatavalues/manage?bitstreamUUID=<BITSTREAM_UUID>`
    // `/core/clarinusermetadatavalues/manage/zip?itemUUID=<ITEM_UUID>`
    let url = this.halService.getRootHref() + '/core/' + ClarinUserMetadata.type.value + '/' +
      CLARIN_USER_METADATA_MANAGE;
    // the page of an item downloads all files when it gets the token
    const zipLink = this.isDownloadingZIP() ? this.hardRedirectService.getCurrentRoute().split('?')[0] : undefined;
    url += this.isDownloadingZIP() ? '/zip?itemUUID=' + this.item$.value.uuid : '?bitstreamUUID=' +
      this.getBitstreamUUID();
    if (!this.isDownloadingZIP() && isNotEmpty(this.accessToken)) {
      url += '&accessToken=' + encodeURIComponent(this.accessToken);
    }
    // Filter the page array to exclude items with metadataKey "IP"
    // and exclude items that are not in the requiredInfo list
    const userMetadata = (this.userMetadata$.value?.page ?? []).filter(item => item.metadataKey !== 'IP' &&
      this.requiredInfo$.value.some(requiredInfo => requiredInfo.name === item.metadataKey));
    // Add IP address into request. Every restricted download must have stored IP address in the `user_metadata` table.
    userMetadata.push(Object.assign(new ClarinUserMetadata(), {
      type: ClarinUserMetadata.type,
      metadataKey: 'IP',
      metadataValue: this.ipAddress$.value,
    }));
    const postRequest = new PostRequest(requestId, url, userMetadata, requestOptions);
    // Send POST request
    this.requestService.send(postRequest);
    // Get response
    const response = this.rdbService.buildFromRequestUUID(requestId);
    // Process response
    response
      .pipe(getFirstCompletedRemoteData())
      .subscribe(responseRD$ => {
        if (hasFailed(responseRD$.state)) {
          // A failed mail server answers with 500, a missing e-mail address with 400
          const mailFailed = [400, 500].includes(responseRD$.statusCode) && this.shouldSeeSendTokenInfo();
          this.notificationService.error(this.translateService.instant(mailFailed ?
            'clarin.license.agreement.notification.cannot.send.email' : 'clarin-license-agreement-page.download-error'));
        }
        if (isEmpty(responseRD$?.payload)) {
          this.isLoading.next(false);
          return;
        }
        const responseStringValue = Object.values(responseRD$.payload).join('');
        // The user will get an email with download link - notification
        if (isEqual(responseStringValue, 'checkEmail')) {
          this.notificationService.info(
            this.translateService.instant('clarin.license.agreement.notification.check.email'));
          void this.navigateToItemPage();
          return;
        } else {
          // Or just download the bitstream by download token
          const downloadToken = Object.values(responseRD$?.payload).join('');
          void this.redirectToDownload(navigation, downloadToken, zipLink);
        }
      });
  }

  private async navigateToItemPage(): Promise<void> {
    try {
      await this.router.navigate([getItemPageRoute(this.item$?.value)],
        { queryParams: isNotEmpty(this.accessToken) ? { accessToken: this.accessToken } : {} });
    } finally {
      this.isLoading.next(false);
    }
  }

  private isDownloadingZIP() {
    // a single file is under `/bitstreams` or `/bitstream`, the pages of an item download all its files
    return !this.router.routerState.snapshot.url.startsWith('/bitstream');
  }

  /**
   * Redirects to the download link of the bitstream.
   * The download token and the request-a-copy access token, when there are any, go as query parameters.
   *
   * @param navigation the navigation which opened this page
   * @param downloadToken
   * @param zipLink the page which downloads all files of the item, not set for a single file
   * @private
   */
  private async redirectToDownload(navigation: Navigation, downloadToken?: string, zipLink?: string): Promise<void> {
    try {
      // The link of a file expires in seconds, so the page is left before the link is requested
      await firstValueFrom(this.downloadReturnService.leaveDownloadPage(this.item$, navigation));
      const fileLink = zipLink ?? await this.getFileLink();

      const params: string[] = [];
      if (downloadToken) {
        params.push(`dtoken=${downloadToken}`);
      }
      if (isNotEmpty(this.accessToken)) {
        params.push(`accessToken=${encodeURIComponent(this.accessToken)}`);
      }
      // Determine whether the URL already contains query parameters
      const separator = fileLink.includes('?') ? '&' : '?';
      const redirectUrl = isEmpty(params) ? fileLink : fileLink + separator + params.join('&');
      const url = await firstValueFrom(this.matomoService.appendVisitorIdToDownload(redirectUrl));
      if (zipLink) {
        this.hardRedirectService.redirect(url);
      } else {
        this.downloadReturnService.openFile(url);
      }
    } catch (error) {
      this.notificationsService.error(this.translateService.instant('clarin-license-agreement-page.download-error'));
    } finally {
      this.isLoading.next(false);
    }
  }

  private async getFileLink(): Promise<string> {
    const bitstream = await firstValueFrom(this.bitstream$.pipe(take(1)));
    return firstValueFrom(
      this.fileService.retrieveFileDownloadLink(bitstream._links.content.href).pipe(
        filter(hasValue),
        take(1),
      ),
    );
  }

  public getMetadataValueByKey(metadataKey: string) {
    let result = '';
    this.userMetadata$.value?.page?.forEach(userMetadata => {
      if (userMetadata.metadataKey === metadataKey) {
        result = userMetadata.metadataValue;
      }
    });
    return result;
  }

  public setMetadataValue(metadataKey: string, newMetadataValue: string) {
    let wasUpdated = false;
    let userMetadataList = cloneDeep(this.userMetadata$?.value?.page);
    if (isEmpty(userMetadataList)) {
      userMetadataList = [];
    }
    userMetadataList.forEach(userMetadata => {
      // Updated the metadataValue for the actual metadataKey
      if (userMetadata.metadataKey === metadataKey) {
        userMetadata.metadataValue = newMetadataValue;
        wasUpdated = true;
      }
    });

    // The metadataValue for the actual metadataKey doesn't exist in the userMetadata$, so add there one
    if (!wasUpdated) {
      userMetadataList.push(Object.assign(new ClarinUserMetadata(), {
        type: ClarinUserMetadata.type,
        metadataKey: metadataKey,
        metadataValue: newMetadataValue,
      }));
    }

    // Update userMetadata$ with new List
    this.userMetadata$.next(buildPaginatedList(
      this.userMetadata$?.value?.pageInfo, userMetadataList, false, this.userMetadata$?.value?._links));
  }

  private getBitstreamUUID() {
    let bitstreamUUID = '';
    this.bitstream$.pipe(take(1)).subscribe( bitstream => {
      bitstreamUUID = bitstream.uuid;
    });
    return bitstreamUUID;
  }

  private loadResourceMappingAndClarinLicense() {
    this.clarinLicenseResourceMappingService.searchBy('byBitstream',
      this.createSearchOptions(this.getBitstreamUUID(), null), false, true,
      followLink('clarinLicense'))
      .pipe(
        getFirstSucceededRemoteListPayload())
      .subscribe(resourceMappingList => {
        // Every bitstream has only one resourceMapping
        const resourceMapping = resourceMappingList?.[0];
        if (isEmpty(resourceMapping)) {
          this.error$.value.push('Cannot load the Resource Mapping');
          return;
        }
        this.resourceMapping$.next(resourceMapping);

        // Load ClarinLicense from resourceMapping
        resourceMapping.clarinLicense
          .pipe(getFirstCompletedRemoteData())
          .subscribe(clarinLicense => {
            if (isEmpty(clarinLicense?.payload)) {
              this.error$.value.push('Cannot load the License');
            }
            this.clarinLicense$.next(clarinLicense?.payload);
            // Load required info from ClarinLicense. We don't want to display SEND_TOKEN as an input field
            this.requiredInfo$.next(isEmpty(clarinLicense?.payload) ? null :
              (clarinLicense.payload.requiredInfo ?? []).filter((info) => info.name !== 'SEND_TOKEN'));
          });
      });
  }

  /**
   * A licence with SEND_TOKEN sends the download link by e-mail
   */
  public shouldSeeSendTokenInfo(): boolean {
    return !!this.clarinLicense$.value?.requiredInfo?.some((info) => info.name === 'SEND_TOKEN');
  }

  private loadUserRegistrationAndUserMetadata() {
    this.userRegistrationService.searchBy('byEPerson',
      this.createSearchOptions(null, this.currentUser$.value?.uuid), false, true,
      followLink('userMetadata'))
      .pipe(getFirstCompletedRemoteData())
      .subscribe(userRegistrationRD$ => {
        if (isNotEmpty(this.currentUser$.value?.uuid) && isEmpty(userRegistrationRD$?.payload)) {
          this.error$.value.push('Cannot load userRegistration');
          return;
        }
        // Every user has only one userRegistration record
        const userRegistration = userRegistrationRD$?.payload?.page?.[0];
        if (isEmpty(userRegistration)) {
          return;
        }
        this.userRegistration$.next(userRegistration);

        // Load user metadata for the current user only from the last transaction
        const params = [
          new RequestParam('userRegUUID', userRegistration.id),
          new RequestParam('bitstreamUUID', this.getBitstreamUUID())];
        const paramOptions = Object.assign(new FindListOptions(), {
          searchParams: [...params],
        });
        this.clarinUserMetadataDataService.searchBy('byUserRegistrationAndBitstream', paramOptions, false)
          .pipe(
            getFirstCompletedRemoteData())
          .subscribe(userMetadata => {
            if (hasFailed(userMetadata.state)) {
              this.error$.value.push('Cannot load userMetadata');
              return;
            }
            this.userMetadata$.next(userMetadata.payload);
          });
      });
  }

  private loadCurrentUser() {
    this.getCurrentUser().pipe(take(1)).subscribe((user) => {
      this.currentUser$.next(user);
    });
  }

  private checkFilledInRequiredInfo() {
    if (!hasValue(this.requiredInfo$.value)) {
      return false;
    }
    const areFilledIn = [];
    // Every requiredInfo.name === userMetadata.metadataKey must have the value in the userMetadata.metadataValue
    this.requiredInfo$?.value?.forEach(requiredInfo => {
      let hasMetadataValue = false;
      // The OPTIONAL metadata keys don't require user input, so we consider them as filled in
      if (this.OPTIONAL_METADATA_KEYS.includes(requiredInfo.name)) {
        hasMetadataValue = true;
      } else {
        this.userMetadata$?.value?.page?.forEach(userMetadata => {
          if (userMetadata.metadataKey === requiredInfo.name) {
            if (isNotEmpty(userMetadata.metadataValue?.trim())) {
              hasMetadataValue = true;
            }
          }
        });
      }
      areFilledIn.push(hasMetadataValue);
    });

    // Some required info wasn't filled in
    if (areFilledIn.includes(false)) {
      return false;
    }

    // Check IP address
    if (isEmpty(this.ipAddress$.value)) {
      return false;
    }

    return true;
  }

  private createSearchOptions(bitstreamUUID: string, ePersonUUID: string) {
    const params = [];
    if (hasValue(bitstreamUUID)) {
      params.push(new RequestParam('bitstreamUUID', bitstreamUUID));
    }
    if (hasValue(ePersonUUID)) {
      params.push(new RequestParam('userUUID', ePersonUUID));
    }
    return Object.assign(new FindListOptions(), {
      searchParams: [...params],
    });
  }

  /**
   * Retrieve the current user
   */
  private getCurrentUser(): Observable<EPerson> {
    return this.auth.isAuthenticated().pipe(
      switchMap((authenticated) => {
        if (authenticated) {
          return this.auth.getAuthenticatedUserFromStore();
        } else {
          return of(undefined);
        }
      }),
    );
  }

  /**
   * Load the user IP Address by API
   * */
  private loadIPAddress() {
    const requestId = this.requestService.generateRequestId();

    const url = this.halService.getRootHref() + '/userinfo/ipaddress';
    const getRequest = new GetRequest(requestId, url);
    // Send GET request
    this.requestService.send(getRequest);
    // Get response
    const response = this.rdbService.buildFromRequestUUID(requestId);
    response
      .pipe(getFirstCompletedRemoteData())
      .subscribe((responseRD$: RemoteData<IPAddress>) => {
        if (hasFailed(responseRD$.state)) {
          this.error$.value.push('Cannot load the IP Address');
          return;
        }
        if (isEmpty(responseRD$?.payload)) {
          return;
        }
        this.ipAddress$.next(responseRD$?.payload?.ipAddress);
      });
  }

  private loadCurrentItem() {
    // Load Item from ItemRestRepository - search method
    this.itemService.searchBy('byBitstream',
      this.createSearchOptions(this.getBitstreamUUID(), null), false, true)
      .pipe(
        getFirstSucceededRemoteListPayload())
      .subscribe(itemList => {
        // The bitstream should be attached only to the one item.
        const item = itemList?.[0];
        if (isEmpty(item)) {
          this.error$.value.push('Cannot load the Item');
          return;
        }
        this.item$.next(item);
      });
  }

  private loadHelpDeskEmail() {
    this.helpDesk$ = this.configurationDataService.findByPropertyName(HELP_DESK_PROPERTY);
  }
}

interface IPAddress {
  ipAddress: string;
}
