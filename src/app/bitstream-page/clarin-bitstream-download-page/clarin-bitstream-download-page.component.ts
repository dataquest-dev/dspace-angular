import {
  AsyncPipe,
  isPlatformServer,
} from '@angular/common';
import {
  Component,
  inject,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import isEqual from 'lodash/isEqual';
import {
  BehaviorSubject,
  combineLatest as observableCombineLatest,
  Observable,
  of,
} from 'rxjs';
import {
  filter,
  find,
  map,
  switchMap,
  take,
  tap,
} from 'rxjs/operators';
import {
  hasCompleted,
  hasFailed,
  RequestEntryState,
} from 'src/app/core/data/request-entry-state.model';
import { redirectOn4xx } from 'src/app/core/shared/authorized.operators';

import { getForbiddenRoute } from '../../app-routing-paths';
import { AuthService } from '../../core/auth/auth.service';
import { RemoteDataBuildService } from '../../core/cache/builders/remote-data-build.service';
import { AuthorizationDataService } from '../../core/data/feature-authorization/authorization-data.service';
import { FeatureID } from '../../core/data/feature-authorization/feature-id';
import { RemoteData } from '../../core/data/remote-data';
import { GetRequest } from '../../core/data/request.models';
import { RequestService } from '../../core/data/request.service';
import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { Bundle } from '../../core/shared/bundle.model';
import { AuthrnBitstream } from '../../core/shared/clarin/bitstream-authorization.model';
import {
  AUTHORIZATION_DENIED_EXCEPTION,
  DOWNLOAD_TOKEN_EXPIRED_EXCEPTION,
  HTTP_STATUS_UNAUTHORIZED,
  MISSING_LICENSE_AGREEMENT_EXCEPTION,
} from '../../core/shared/clarin/constants';
import { FileService } from '../../core/shared/file.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import {
  getFirstCompletedRemoteData,
  getRemoteDataPayload,
} from '../../core/shared/operators';
import {
  hasValue,
  isEmpty,
  isNotEmpty,
  isUndefined,
} from '../../shared/empty.util';
import { MatomoService } from '../../statistics/matomo.service';
import { ClarinBitstreamAuthorizationDeniedComponent } from '../clarin-bitstream-authorization-denied/clarin-bitstream-authorization-denied.component';
import { ClarinBitstreamTokenExpiredComponent } from '../clarin-bitstream-token-expired/clarin-bitstream-token-expired.component';
import { ClarinLicenseAgreementPageComponent } from '../clarin-license-agreement-page/clarin-license-agreement-page.component';
import { DownloadReturnService } from '../download-return.service';

/**
 * `/<BITSTREAM_UUID>/download` page
 * This component decides if the bitstream will be downloaded or if the user must fill in some user metadata or
 * if the path contains `dtoken` parameter the component tries to download the bitstream with the token.
 * A request-a-copy `accessToken` from the URL goes with the CLARIN check, the licence page, the login and the final
 * content URL.
 */
@Component({
  imports: [
    AsyncPipe,
    ClarinBitstreamAuthorizationDeniedComponent,
    ClarinBitstreamTokenExpiredComponent,
    ClarinLicenseAgreementPageComponent,
    TranslateModule,
  ],
  selector: 'ds-clarin-bitstream-download-page',
  templateUrl: './clarin-bitstream-download-page.component.html',
  styleUrls: ['./clarin-bitstream-download-page.component.scss'],
})
export class ClarinBitstreamDownloadPageComponent implements OnInit {

  bitstream$: Observable<Bitstream>;
  bitstreamRD$: Observable<RemoteData<Bitstream>>;
  downloadStatus: BehaviorSubject<string> = new BehaviorSubject('');
  zipDownloadLink: BehaviorSubject<string> = new BehaviorSubject('');
  dtoken: string;
  accessToken: string;

  private matomoService = inject(MatomoService);
  private downloadReturnService = inject(DownloadReturnService);
  private platformId = inject(PLATFORM_ID);
  private navigation = this.downloadReturnService.getNavigation();

  constructor(
    protected route: ActivatedRoute,
    protected router: Router,
    protected auth: AuthService,
    protected authorizationService: AuthorizationDataService,
    protected hardRedirectService: HardRedirectService,
    protected requestService: RequestService,
    protected rdbService: RemoteDataBuildService,
    protected halService: HALEndpointService,
    protected fileService: FileService,
  ) { }

  ngOnInit(): void {
    // Get dtoken
    this.dtoken = isUndefined(this.route.snapshot.queryParams.dtoken) ? null : this.route.snapshot.queryParams.dtoken;
    // Get the request-a-copy accessToken sent in the approval e-mail
    this.accessToken = isUndefined(this.route.snapshot.queryParams.accessToken) ? null :
      this.route.snapshot.queryParams.accessToken;

    if (isUndefined(this.bitstreamRD$)) {
      this.bitstreamRD$ = this.route.data.pipe(
        filter((data) => hasValue(data.bitstream)),
        map((data) => data.bitstream));
    }

    this.bitstream$ = this.bitstreamRD$.pipe(
      redirectOn4xx(this.router, this.auth),
      getRemoteDataPayload(),
    );

    this.bitstream$.pipe(
      switchMap((bitstream: Bitstream) => {
        const requestId = this.requestService.generateRequestId();
        const headRequest = new GetRequest(requestId, this.getAuthorizationUrl(bitstream));
        this.requestService.send(headRequest);

        const clarinIsAuthorized$ = this.rdbService.buildFromRequestUUID(requestId);
        // Clarin authorization will check dtoken parameter from the request
        const dtoken = isNotEmpty(this.dtoken) ? '?dtoken=' + this.dtoken : '';
        const isAuthorized$ = this.authorizationService.isAuthorized(FeatureID.CanDownload, isNotEmpty(bitstream) ? bitstream.self + dtoken : undefined, undefined, false);
        const isLoggedIn$ = this.auth.isAuthenticated();
        return observableCombineLatest([clarinIsAuthorized$, isAuthorized$, isLoggedIn$, of(bitstream)]);
      }),
      filter(([clarinIsAuthorized, isAuthorized, isLoggedIn, bitstream]: [RemoteData<any>, boolean, boolean, Bitstream]) => hasValue(isAuthorized) && hasValue(isLoggedIn) && hasValue(clarinIsAuthorized) && hasCompleted(clarinIsAuthorized.state)),
      take(1),
      switchMap(([clarinIsAuthorized, isAuthorized, isLoggedIn, bitstream]: [RemoteData<any>, boolean, boolean, Bitstream]) => {
        const isAuthorizedByClarin = this.processClarinAuthorization(clarinIsAuthorized);
        if (isAuthorizedByClarin && (isAuthorized || isNotEmpty(this.accessToken)) && isLoggedIn) {
          // The link expires in seconds, so the page is left before the link is requested
          return this.leavePage(bitstream).pipe(
            switchMap(() => this.fileService.retrieveFileDownloadLink(bitstream._links.content.href)),
            filter((fileLink) => hasValue(fileLink)),
            take(1),
            map((fileLink) => {
              return [isAuthorizedByClarin, isAuthorized, isLoggedIn, bitstream, fileLink];
            }));
        } else {
          return [[isAuthorizedByClarin, isAuthorized, isLoggedIn, bitstream, '']];
        }
      }),
    ).subscribe(([isAuthorizedByClarin, isAuthorized, isLoggedIn, bitstream, fileLink]: [boolean, boolean, boolean, Bitstream, string]) => {
      let bitstreamURL = bitstream._links.content.href;
      // Clarin Authorization is approving the user by token
      if (isAuthorizedByClarin) {
        fileLink = this.addDownloadParams(fileLink);
        bitstreamURL = this.addDownloadParams(bitstreamURL);
      }
      if (isNotEmpty(this.zipDownloadLink.getValue())) {
        const authToken = fileLink.substring(fileLink.indexOf('authentication-token'));
        const currentZipDownloadLink = this.zipDownloadLink.getValue();
        const separator = currentZipDownloadLink.includes('?') ? '&' : '?';
        fileLink = currentZipDownloadLink + separator + authToken;
        bitstreamURL = this.zipDownloadLink.getValue();
      }
      // fileLink = 'http://localhost:8080/server/api/core/bitstreams/d9a41f84-a470-495a-8821-20e0a18e9276/content';
      // bitstreamURL = 'http://localhost:8080/server/api/core/bitstreams/d9a41f84-a470-495a-8821-20e0a18e9276/content';
      if ((isAuthorized || isAuthorizedByClarin) && isLoggedIn && isNotEmpty(fileLink)) {
        this.downloadStatus.next(RequestEntryState.Success);
        this.matomoService.appendVisitorIdToDownload(fileLink).subscribe((url: string) => this.redirectToContent(url));
      } else if ((isAuthorized || isAuthorizedByClarin) && !isLoggedIn) {
        this.downloadStatus.next(RequestEntryState.Success);
        // Server-side too, so crawlers get a 302. Logged-in users keep the client-side
        // redirect: a server 302 right after login left the browser on the login page.
        this.leavePage(bitstream).pipe(
          switchMap(() => this.matomoService.appendVisitorIdToDownload(bitstreamURL)),
        ).subscribe((url: string) => this.downloadReturnService.openFile(url));
      } else if (!(isAuthorized || isAuthorizedByClarin) && isLoggedIn &&
        this.downloadStatus.value === (RequestEntryState.Error as string)) {
        // this.downloadStatus is `ERROR` - no CLARIN exception is thrown up
        this.downloadStatus.next(HTTP_STATUS_UNAUTHORIZED.toString());
        this.router.navigateByUrl(getForbiddenRoute(), { skipLocationChange: true });
      } else if (!(isAuthorized || isAuthorizedByClarin) && !isLoggedIn && isEmpty(this.downloadStatus.value)) {
        this.auth.setRedirectUrl(this.router.url);
        this.router.navigateByUrl('login');
      }
    });
  }

  /**
   * The endpoint which tells if the bitstream may be downloaded, with the tokens of this page.
   */
  protected getAuthorizationUrl(bitstream: Bitstream): string {
    return this.addDownloadParams(this.halService.getRootHref() + '/' + AuthrnBitstream.type.value + '/' + bitstream.uuid);
  }

  /**
   * Adds the `dtoken` and the request-a-copy `accessToken` of this page to the url.
   */
  addDownloadParams(url: string): string {
    const params: string[] = [];
    if (isNotEmpty(this.dtoken)) {
      params.push('dtoken=' + this.dtoken);
    }
    if (isNotEmpty(this.accessToken)) {
      params.push('accessToken=' + encodeURIComponent(this.accessToken));
    }
    if (isEmpty(params)) {
      return url;
    }
    return url + (url.includes('?') ? '&' : '?') + params.join('&');
  }

  /**
   * Returns the user to the page before the download. Emits when the download may start.
   */
  private leavePage(bitstream: Bitstream): Observable<unknown> {
    if (isPlatformServer(this.platformId)) {
      return of(true);
    }
    if (this.downloadReturnService.isOpenedFromHistory(this.navigation)) {
      return this.downloadReturnService.openItem(this.getItem(bitstream), this.navigation).pipe(filter((hasItem) => !hasItem));
    }
    return this.downloadReturnService.leaveDownloadPage(this.getItem(bitstream), this.navigation);
  }

  /**
   * The item of the downloaded file, or nothing when the file belongs to no item. Fails when the item cannot be loaded.
   */
  protected getItem(bitstream: Bitstream): Observable<Item> {
    const checkFailure = tap((rd: RemoteData<any>) => {
      if (rd?.hasFailed) {
        throw new Error(rd.errorMessage);
      }
    });
    return bitstream.bundle?.pipe(
      getFirstCompletedRemoteData(),
      checkFailure,
      switchMap((bundleRD: RemoteData<Bundle>) => bundleRD.payload?.item ?? of(undefined)),
      find((itemRD: RemoteData<Item>) => !itemRD?.isLoading),
      checkFailure,
      map((itemRD: RemoteData<Item>) => itemRD?.payload),
    ) ?? of(undefined);
  }

  /**
   * Starts the download.
   */
  redirectToContent(url: string) {
    if (!isPlatformServer(this.platformId)) {
      this.downloadReturnService.openFile(url);
    }
  }

  /**
   * Check if the response contains error: MissingLicenseAgreementException or DownloadTokenExpiredException and
   * show components.
   */
  processClarinAuthorization(requestEntry: RemoteData<any>) {
    if (isEqual(requestEntry?.statusCode, 200)) {
      // User is authorized -> start downloading
      this.downloadStatus.next(RequestEntryState.Success);
      return true;
    } else if (hasFailed(requestEntry.state)) {
      // User is not authorized
      if (requestEntry?.statusCode === HTTP_STATUS_UNAUTHORIZED) {
        switch (requestEntry?.errorMessage) {
          case MISSING_LICENSE_AGREEMENT_EXCEPTION:
            // Show License Agreement page with required user data for the current license
            this.downloadStatus.next(MISSING_LICENSE_AGREEMENT_EXCEPTION);
            return false;
          case DOWNLOAD_TOKEN_EXPIRED_EXCEPTION:
            // Token is expired or wrong -> try to download without token
            this.downloadStatus.next(DOWNLOAD_TOKEN_EXPIRED_EXCEPTION);
            return false;
          default:
            if (requestEntry?.errorMessage && requestEntry?.errorMessage.startsWith(AUTHORIZATION_DENIED_EXCEPTION)) {
              this.downloadStatus.next(AUTHORIZATION_DENIED_EXCEPTION);
            }
            return false;
        }
      }
      // Another failure reason show error page
      this.downloadStatus.next(RequestEntryState.Error);
      return false;
    }
  }
}
