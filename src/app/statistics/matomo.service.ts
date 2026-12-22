import { Location } from '@angular/common';
import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { NavigationEnd } from '@angular/router';
import {
  MatomoInitializerService,
  MatomoTracker,
} from 'ngx-matomo-client';
import {
  combineLatest,
  from as fromPromise,
  Observable,
  of,
  ReplaySubject,
} from 'rxjs';
import {
  catchError,
  first,
  map,
  switchMap,
  take,
  tap,
  timeout,
} from 'rxjs/operators';

import { environment } from '../../environments/environment';
import { ConfigurationDataService } from '../core/data/configuration-data.service';
import { RemoteData } from '../core/data/remote-data';
import { NativeWindowService } from '../core/services/window.service';
import { ConfigurationProperty } from '../core/shared/configuration-property.model';
import { getFirstCompletedRemoteData } from '../core/shared/operators';
import { OrejimeService } from '../shared/cookies/orejime.service';
import { isNotEmpty } from '../shared/empty.util';

export const MATOMO_TRACKER_URL = 'matomo.tracker.url';
export const MATOMO_SITE_ID = 'matomo.request.siteid';

export const MATOMO_ENABLED = 'matomo.enabled';

/**
 * Service to manage Matomo analytics integration.
 * Handles initialization and consent management for Matomo tracking.
 */
@Injectable({
  providedIn: 'root',
})
/**
 * Service responsible for managing Matomo analytics tracking and consent.
 * Provides methods for initializing tracking, managing consent, and appending visitor identifiers.
 */
export class MatomoService {
  /** Injects the MatomoInitializerService to initialize the Matomo tracker. */
  matomoInitializer: MatomoInitializerService;

  /** Injects the MatomoTracker to manage Matomo tracking operations. */
  matomoTracker: MatomoTracker;

  /** Injects the OrejimeService to manage cookie consent preferences. */
  orejimeService = inject(OrejimeService);

  /** Injects the NativeWindowService to access the native window object. */
  _window = inject(NativeWindowService);

  /** Injects the ConfigurationService. */
  configService = inject(ConfigurationDataService);

  /** Handle of the item whose page view is about to be tracked, when the current page has one. */
  private itemHandle: string;

  /** Whether the visitor consents to Matomo; undefined until the saved preference or an explicit choice is known. */
  private consent: boolean;

  /** The consent in force at the point Matomo has reached in its command queue. */
  private consentInQueue = false;

  /** Whether the router queued the current page view without consent. */
  private pageViewWithoutConsent = false;

  /** Site id and tracker URL, once Matomo is enabled and configured. */
  private trackerConfig: { siteId: string, trackerUrl: string };

  private scriptInjected = false;

  private statusSubject = new ReplaySubject<'loading' | 'loaded' | 'error'>(1);
  private status$ = this.statusSubject.asObservable();

  constructor(private injector: EnvironmentInjector) {
    this.statusSubject.next('loading');
  }

  /**
   * This method indicates that the Matomo script loaded successfully thus we set state to loaded
   */
  markAsLoaded() {
    this.statusSubject.next('loaded');
  }

  /**
   * This method indicates that the Matomo script failed to download or execute and sets state to error
   */
  markAsError() {
    this.statusSubject.next('error');
  }

  /**
   * Initializes the Matomo tracker if in production environment.
   * Sets up the changeMatomoConsent function on the native window object.
   * Applies cookie consent preferences as soon as they are known.
   */
  init() {
    if (this._window.nativeWindow) {
      this._window.nativeWindow.changeMatomoConsent = this.changeMatomoConsent;
    }

    if (environment.production) {
      this.matomoTracker = runInInjectionContext(this.injector, () => inject(MatomoTracker));
      // Set before the router queues its first page view. Matomo then empties, and never sends, every request
      // queued without consent, even when it runs the queue after a later consent.
      this.matomoTracker.setCustomRequestProcessing((request: string) => this.consentInQueue ? request : '');
      // The first page view sends document.referrer, which can be a page of this site with a token
      const referrer = this._window.nativeWindow?.document?.referrer ?? '';
      const maskedReferrer = maskTokens(referrer);
      if (maskedReferrer !== referrer) {
        this.matomoTracker.setReferrerUrl(maskedReferrer);
      }

      if (environment.info?.enableCookieConsentPopup === false) {
        this.changeMatomoConsent(true);
      } else {
        this.orejimeService.getSavedPreferences().subscribe((preferences) => {
          if (this.consent === undefined) {
            this.changeMatomoConsent(preferences?.matomo);
          }
        });
      }

      const isMatomoEnabled$ = this.isMatomoEnabled$().pipe(
        // Do not wait for the other settings: Matomo will never load, so a download must not wait for it.
        tap((isMatomoEnabled) => {
          if (!isMatomoEnabled) {
            this.markAsError();
          }
        }),
      );
      combineLatest([isMatomoEnabled$, this.getSiteId$(), this.getTrackerUrl$()])
        .subscribe(([isMatomoEnabled, siteId, trackerUrl]) => {
          if (isMatomoEnabled && siteId && trackerUrl) {
            this.matomoInitializer = runInInjectionContext(this.injector, () => inject(MatomoInitializerService));
            this.trackerConfig = { siteId, trackerUrl };
            this.initializeTrackerIfReady();
          } else {
            this.markAsError();
          }
        });
    }
  }

  /** Loads the Matomo script once, when consent is given and the configuration is valid. */
  private initializeTrackerIfReady() {
    if (this.consent && this.trackerConfig && !this.scriptInjected) {
      this.scriptInjected = true;
      this.matomoInitializer.initializeTracker(this.trackerConfig);
    }
  }

  /**
   * Applies the visitor's Matomo consent. Consent and configuration together load the Matomo script.
   * A consent tracks the current page if the router queued it without consent. A revocation stops tracking,
   * and Matomo deletes its cookies.
   * @param consent - A boolean indicating whether consent is given for Matomo tracking.
   */
  changeMatomoConsent = (consent: boolean) => {
    if (!this.matomoTracker) {
      return;
    }
    const wasGiven = !!this.consent;
    const given = !!consent;
    this.consent = given;
    if (given === wasGiven) {
      return;
    }
    this.initializeTrackerIfReady();
    this.runInQueue((matomo) => {
      this.consentInQueue = given;
      if (given) {
        matomo.setConsentGiven();
      } else {
        matomo.forgetConsentGiven();
      }
    });
    if (given && this.pageViewWithoutConsent) {
      this.pageViewWithoutConsent = false;
      this.matomoTracker.trackPageView();
    }
  };

  /**
   * Remembers whether the router queues the coming page view without consent, so that page is tracked once
   * consent is given.
   */
  notePageView() {
    this.pageViewWithoutConsent = !this.consent;
  }

  /**
   * Appends the Matomo visitor ID to the given URL, while the visitor consents to Matomo.
   * @param url - The original URL to which the visitor ID will be added.
   * @returns An Observable that emits the URL with the visitor ID appended, or the URL unchanged without consent.
   */
  appendVisitorId(url: string): Observable<string> {
    if (!this.consent || !this.scriptInjected) {
      return of(url);
    }
    return fromPromise(this.matomoTracker?.getVisitorId())
      .pipe(
        map(visitorId => this.appendTrackerId(url, visitorId)),
        take(1),
      );
  }

  /**
   * Appends the Matomo visitor ID to the address of a file, so the download belongs to the visitor of the page view.
   * With consent the download waits for Matomo to load, but not longer than a second.
   * @param url - The address of the file.
   * @returns An Observable that emits the address, with the visitor ID when Matomo knows it.
   */
  appendVisitorIdToDownload(url: string): Observable<string> {
    if (!this.consent) {
      return of(url);
    }
    return this.status$.pipe(
      first((status) => status !== 'loading'),
      switchMap((status) => status === 'loaded' ? this.appendVisitorId(url) : of(url)),
      timeout(1000),
      catchError(() => of(url)),
    );
  }

  /**
   * Remembers the item handle the view tracker reported for the page view that follows.
   */
  setItemHandle(handle: string) {
    this.itemHandle = handle;
  }

  /**
   * Reports the remembered handle in the configured custom dimension and forgets it, so the next
   * page view is not attributed to the previous item. No dimension id configured, nothing is sent.
   */
  applyItemCustomDimension() {
    const handle = this.itemHandle;
    this.itemHandle = undefined;

    const dimensionId = environment.matomo?.dimensionId;
    if (!dimensionId) {
      return;
    }

    // the tracker queues commands until the script is initialised, so the first page view of a
    // session keeps its dimension even though init() has not run yet
    const tracker = this.matomoTracker ?? runInInjectionContext(this.injector, () => inject(MatomoTracker));
    if (isNotEmpty(handle)) {
      tracker.setCustomDimension(dimensionId, handle);
    } else {
      tracker.deleteCustomDimension(dimensionId);
    }
  }

  /**
   * Retrieves the Matomo tracker URL from the configuration service.
   * @returns An Observable that emits the Matomo tracker URL if available.
   */
  getTrackerUrl$() {

    if (isNotEmpty(environment.matomo?.trackerUrl)) {
      return of(environment.matomo.trackerUrl);
    }

    return this.configService.findByPropertyName(MATOMO_TRACKER_URL)
      .pipe(
        getFirstCompletedRemoteData(),
        map((res: RemoteData<ConfigurationProperty>) => {
          return res.hasSucceeded && res.payload && isNotEmpty(res.payload.values) && res.payload.values[0];
        }),
      );
  }

  /**
   * Retrieves the Matomo site ID from the configuration service.
   * @returns An Observable that emits the Matomo site ID if available.
   */
  getSiteId$() {
    return this.configService.findByPropertyName(MATOMO_SITE_ID)
      .pipe(
        getFirstCompletedRemoteData(),
        map((res: RemoteData<ConfigurationProperty>) => {
          return res.hasSucceeded && res.payload && isNotEmpty(res.payload.values) && res.payload.values[0];
        }),
      );
  }

  /**
   * Checks if Matomo tracking is enabled by retrieving the configuration property.
   * @returns An Observable that emits a boolean indicating whether Matomo tracking is enabled.
   */
  isMatomoEnabled$(): Observable<boolean> {
    return this.configService.findByPropertyName(MATOMO_ENABLED)
      .pipe(
        getFirstCompletedRemoteData(),
        map((res: RemoteData<ConfigurationProperty>) => {
          return res.hasSucceeded && res.payload && isNotEmpty(res.payload.values) &&
            res.payload.values[0]?.toLowerCase() === 'true';
        }),
      );
  }

  /**
   * Checks if Matomo script loaded correctly
   * @returns An Observable that emits a boolean indicating whether Matomo script loaded correctly.
   */
  isMatomoScriptLoaded$(): Observable<boolean> {
    return this.status$.pipe(
      map(status => status === 'loaded'),
    );
  }

  /**
   * Appends the visitor ID as a query parameter to the given URL.
   * @param url - The original URL to modify
   * @param visitorId - The visitor ID to append to the URL
   * @returns The updated URL with the visitor ID added as a 'trackerId' query parameter
   */
  private appendTrackerId(url: string, visitorId: string) {
    const updatedURL = new URL(url);
    if (isNotEmpty(visitorId)) {
      updatedURL.searchParams.append('trackerId', visitorId);
    }
    return updatedURL.toString();
  }

  /**
   * Runs fn on the Matomo tracker when Matomo reaches it in its command queue. Matomo would run a queued
   * 'setConsentGiven' name before the commands queued ahead of it, so consent changes go through here.
   */
  private runInQueue(fn: (matomo: any) => void) {
    this._window.nativeWindow._paq.push([function () {
      fn(this);
    }]);
  }
}

/**
 * Matomo router interceptor, run by ngx-matomo right before it sends a page view.
 */
export function matomoItemDimensionInterceptor(): void {
  inject(MatomoService).applyItemCustomDimension();
}

/**
 * Matomo router interceptor that notes whether the coming page view is queued without consent.
 */
export function matomoConsentInterceptor(): void {
  inject(MatomoService).notePageView();
}

/** A URL character given by its hex code, encoded once or more, e.g. %2F or %252F for / */
const encoded = (hex: string) => `%(?:25)*(?:${hex})`;

/** The value of a parameter after ? & or # whose name ends with token or netid, up to the next & or #, encoded or not */
const TOKEN_PARAM = new RegExp(
  `((?:[?&#]|${encoded('3F|26|23')})[^=&#%]*(?:token|netid)(?:=|${encoded('3D')}))` +
  `(?:(?![&#]|${encoded('26|23')}).)+`,
  'gi',
);

/** The path segment after a page that takes a token, up to the next / ? & or #, encoded or not */
const TOKEN_SEGMENT = new RegExp(
  `((?:/|${encoded('2F')})(?:request-a-copy|forgot|register|external-login|review-account)(?:/|${encoded('2F')}))` +
  `(?:(?![/?&#]|${encoded('2F|3F|26|23')}).)+`,
  'gi',
);

/**
 * Puts *** in place of tokens in a URL, also when the URL is encoded twice (the redirect of the end user agreement).
 */
function maskTokens(url: string): string {
  return url.replace(TOKEN_PARAM, '$1***').replace(TOKEN_SEGMENT, '$1***');
}

/**
 * Matomo page URL provider. Like the default one it adds the base href, but without tokens.
 * The next page view sends the same URL as referrer.
 */
export function matomoPageUrlProvider(event: NavigationEnd): Observable<string> {
  return of(inject(Location).prepareExternalUrl(maskTokens(event.urlAfterRedirects)));
}
