import { APP_BASE_HREF } from '@angular/common';
import {
  EnvironmentInjector,
  Injector,
} from '@angular/core';
import {
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';
import {
  provideRouter,
  Router,
} from '@angular/router';
import {
  MatomoInitializerService,
  MatomoTracker,
  provideMatomo,
  withPageUrlProvider,
  withRouter,
} from 'ngx-matomo-client';
import { MatomoTestingModule } from 'ngx-matomo-client/testing';
import {
  firstValueFrom,
  of,
  Subject,
} from 'rxjs';

import { environment } from '../../environments/environment';
import { ConfigurationDataService } from '../core/data/configuration-data.service';
import { RemoteData } from '../core/data/remote-data';
import {
  NativeWindowRef,
  NativeWindowService,
} from '../core/services/window.service';
import { ConfigurationProperty } from '../core/shared/configuration-property.model';
import { OrejimeService } from '../shared/cookies/orejime.service';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../shared/remote-data.utils';
import {
  MATOMO_ENABLED,
  MATOMO_SITE_ID,
  MATOMO_TRACKER_URL,
  matomoConsentInterceptor,
  matomoItemDimensionInterceptor,
  matomoPageUrlProvider,
  MatomoService,
} from './matomo.service';

describe('MatomoService', () => {
  let service: MatomoService;
  let matomoTracker: jasmine.SpyObj<MatomoTracker>;
  let matomoInitializer: jasmine.SpyObj<MatomoInitializerService>;
  let orejimeService: jasmine.SpyObj<OrejimeService>;
  let nativeWindowService: jasmine.SpyObj<NativeWindowRef>;
  let configService: jasmine.SpyObj<ConfigurationDataService>;
  let paq: any[];

  beforeEach(() => {
    paq = [];
    matomoTracker = jasmine.createSpyObj('MatomoTracker', ['setConsentGiven', 'forgetConsentGiven', 'getVisitorId', 'setCustomDimension', 'deleteCustomDimension', 'setCustomRequestProcessing', 'trackPageView', 'setReferrerUrl']);
    // like ngx-matomo, the tracker queues its commands for matomo.js
    matomoTracker.setConsentGiven.and.callFake(() => paq.push(['setConsentGiven']));
    matomoTracker.forgetConsentGiven.and.callFake(() => paq.push(['forgetConsentGiven']));
    matomoTracker.setCustomRequestProcessing.and.callFake((processor) => paq.push(['setCustomRequestProcessing', processor]));
    matomoTracker.trackPageView.and.callFake(() => paq.push(['trackPageView']));
    matomoInitializer = jasmine.createSpyObj('MatomoInitializerService', ['initializeTracker', 'initialize']);
    orejimeService = jasmine.createSpyObj('OrejimeService', ['getSavedPreferences']);
    orejimeService.getSavedPreferences.and.returnValue(of(undefined));
    nativeWindowService = jasmine.createSpyObj('NativeWindowService', [], { nativeWindow: { _paq: paq } });
    configService = jasmine.createSpyObj('ConfigurationDataService', ['findByPropertyName']);
    configService.findByPropertyName.and.returnValue(createFailedRemoteDataObject$());

    TestBed.configureTestingModule({
      imports: [MatomoTestingModule.forRoot()],
      providers: [
        { provide: MatomoTracker, useValue: matomoTracker },
        { provide: MatomoInitializerService, useValue: matomoInitializer },
        { provide: OrejimeService, useValue: orejimeService },
        { provide: NativeWindowService, useValue: nativeWindowService },
        { provide: ConfigurationDataService, useValue: configService },
        { provide: Injector, useValue: TestBed },
      ],
    });

    service = TestBed.inject(MatomoService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should set changeMatomoConsent on native window', () => {
    orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));
    service.init();
    expect(nativeWindowService.nativeWindow.changeMatomoConsent).toBe(service.changeMatomoConsent);
  });

  describe('referrer of the first page view', () => {
    let previousProduction: boolean;

    beforeEach(() => {
      previousProduction = environment.production;
      environment.production = true;
    });

    afterEach(() => {
      environment.production = previousProduction;
    });

    it('should mask a token in it', () => {
      nativeWindowService.nativeWindow.document = { referrer: 'https://example.org/repository/items/x?dtoken=abc' } as Document;

      service.init();

      expect(matomoTracker.setReferrerUrl).toHaveBeenCalledWith('https://example.org/repository/items/x?dtoken=***');
    });

    it('should leave it to Matomo when it has no token', () => {
      nativeWindowService.nativeWindow.document = { referrer: 'https://www.google.com/' } as Document;

      service.init();

      expect(matomoTracker.setReferrerUrl).not.toHaveBeenCalled();
    });
  });

  it('should initialize tracker with values from angular configuration', () => {
    environment.production = true;
    environment.matomo = { trackerUrl: 'http://localhost:80801' };
    configService.findByPropertyName.withArgs(MATOMO_TRACKER_URL).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(),{ values: ['http://matomo'] })),
    );
    configService.findByPropertyName.withArgs(MATOMO_ENABLED).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(),{ values: ['true'] })),
    );
    configService.findByPropertyName.withArgs(MATOMO_SITE_ID).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: ['1'] })));
    orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));

    service.init();

    expect(matomoInitializer.initializeTracker).toHaveBeenCalledWith({
      siteId: '1',
      trackerUrl: 'http://localhost:80801',
    });
  });

  it('should initialize tracker with REST configuration correct parameters in production', fakeAsync(() => {
    environment.production = true;
    environment.matomo = { trackerUrl: '' };
    configService.findByPropertyName.withArgs(MATOMO_TRACKER_URL).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(),{ values: ['http://example.com'] })),
    );
    configService.findByPropertyName.withArgs(MATOMO_ENABLED).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(),{ values: ['true'] })),
    );
    configService.findByPropertyName.withArgs(MATOMO_SITE_ID).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: ['1'] })));
    orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));

    service.init();

    tick();

    expect(matomoInitializer.initializeTracker).toHaveBeenCalledWith({
      siteId: '1',
      trackerUrl: 'http://example.com',
    });
  }));

  it('should not initialize tracker if not in production', () => {
    environment.production = false;

    service.init();

    expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();
  });

  it('should not initialize tracker if matomo is disabled', () => {
    environment.production = true;
    environment.matomo = { trackerUrl: '' };
    configService.findByPropertyName.withArgs(MATOMO_TRACKER_URL).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(),{ values: ['http://example.com'] })),
    );
    configService.findByPropertyName.withArgs(MATOMO_ENABLED).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(),{ values: ['false'] })),
    );
    configService.findByPropertyName.withArgs(MATOMO_SITE_ID).and.returnValue(
      createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: ['1'] })));
    orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));

    service.init();

    expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();
  });

  describe('consent', () => {
    const trackerUrl = 'https://matomo.example.org/';
    let sent: string[];
    let consentCalls: string[];
    let runQueue: () => void;
    let previousEnvironment;

    const consent = (given: boolean) => nativeWindowService.nativeWindow.changeMatomoConsent(given);

    // The router's commands for one page view: url, interceptors, page view
    const routerPageView = (url: string) => {
      paq.push(['setCustomUrl', url]);
      TestBed.runInInjectionContext(() => matomoConsentInterceptor());
      paq.push(['trackPageView']);
    };

    // Runs the commands not run yet, like matomo.js: on load it runs the queued consent names first, requests go
    // through the request processor, and Matomo holds them while consent is required and sends the held ones on
    // setConsentGiven, skipping empty ones
    const createMatomo = () => {
      let processor = (request: string) => request;
      let url: string;
      let held: string[];
      const send = (request: string) => request && sent.push(request);
      const requireConsent = () => held = held ?? [];
      const matomo = {
        setCustomRequestProcessing: (fn) => processor = fn,
        setCustomUrl: (value) => url = value,
        trackPageView: () => held ? held.push(processor(`url=${url}`)) : send(processor(`url=${url}`)),
        requireConsent,
        forgetConsentGiven: () => {
          consentCalls.push('forgetConsentGiven');
          requireConsent();
        },
        setConsentGiven: () => {
          consentCalls.push('setConsentGiven');
          held?.forEach(send);
          held = undefined;
        },
      };
      const runFirstOnLoad = ['requireConsent', 'setConsentGiven'];
      const run = ([command, ...args]) => typeof command === 'function' ? command.apply(matomo, args) : matomo[command]?.(...args);
      let next = 0;
      let loaded = false;
      return () => {
        let commands = paq.slice(next);
        next = paq.length;
        if (!loaded) {
          loaded = true;
          commands = [
            ...commands.filter(([command]) => runFirstOnLoad.includes(command)),
            ...commands.filter(([command]) => !runFirstOnLoad.includes(command)),
          ];
        }
        commands.forEach(run);
      };
    };

    const configureMatomo = (enabled = 'true', siteId = '1') => {
      configService.findByPropertyName.withArgs(MATOMO_ENABLED).and.returnValue(
        createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: [enabled] })));
      configService.findByPropertyName.withArgs(MATOMO_SITE_ID).and.returnValue(
        createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: [siteId] })));
    };

    beforeEach(() => {
      previousEnvironment = { production: environment.production, matomo: environment.matomo, info: environment.info };
      environment.production = true;
      environment.matomo = { trackerUrl };
      environment.info = { ...environment.info, enableCookieConsentPopup: true };
      sent = [];
      consentCalls = [];
      runQueue = createMatomo();
      configureMatomo();
    });

    afterEach(() => {
      Object.assign(environment, previousEnvironment);
    });

    const delaySiteId = () => {
      const siteId$ = new Subject<RemoteData<ConfigurationProperty>>();
      configService.findByPropertyName.withArgs(MATOMO_SITE_ID).and.returnValue(siteId$);
      return () => siteId$.next(createSuccessfulRemoteDataObject(Object.assign(new ConfigurationProperty(), { values: ['1'] })));
    };

    it('should keep a consent given before the configuration has loaded', () => {
      const emitSiteId = delaySiteId();
      service.init();
      consent(true);
      expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();

      routerPageView('/landing');
      routerPageView('/current');
      emitSiteId();
      runQueue();

      expect(matomoInitializer.initializeTracker).toHaveBeenCalledOnceWith({ siteId: '1', trackerUrl });
      expect(sent).toEqual(['url=/landing', 'url=/current']);
    });

    it('should keep a revocation made before the configuration has loaded', () => {
      const emitSiteId = delaySiteId();
      orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));
      service.init();

      consent(false);
      emitSiteId();

      expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();
    });

    it('should ignore a late saved preference after an explicit revocation', () => {
      const emitSiteId = delaySiteId();
      const preferences$ = new Subject<{ matomo: boolean }>();
      orejimeService.getSavedPreferences.and.returnValue(preferences$);
      service.init();

      consent(false);
      preferences$.next({ matomo: true });
      emitSiteId();

      expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();
    });

    it('should send every page view of a returning visitor while the configuration loads', async () => {
      const emitSiteId = delaySiteId();
      const url = 'http://example.com/';
      orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));
      service.init();

      expect(await firstValueFrom(service.appendVisitorId(url))).toBe(url);
      expect(matomoTracker.getVisitorId).not.toHaveBeenCalled();
      routerPageView('/landing');
      routerPageView('/current');
      emitSiteId();
      runQueue();

      expect(matomoInitializer.initializeTracker).toHaveBeenCalledOnceWith({ siteId: '1', trackerUrl });
      expect(sent).toEqual(['url=/landing', 'url=/current']);
    });

    it('should load Matomo and track the current page only once the visitor consents', () => {
      service.init();
      routerPageView('/items/before-consent');
      routerPageView('/items/current');
      consent(false);

      expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();

      consent(true);
      runQueue();

      expect(matomoInitializer.initializeTracker).toHaveBeenCalledOnceWith({ siteId: '1', trackerUrl });
      expect(sent).toEqual(['url=/items/current']);
    });

    it('should stop tracking on revocation and never send activity from the declined period', () => {
      orejimeService.getSavedPreferences.and.returnValue(of({ matomo: true }));
      service.init();
      routerPageView('/accepted');
      runQueue();

      consent(false);
      routerPageView('/declined');
      routerPageView('/current');
      runQueue();

      expect(sent).toEqual(['url=/accepted']);
      expect(consentCalls).toEqual(['setConsentGiven', 'forgetConsentGiven']);

      consent(true);
      routerPageView('/next');
      runQueue();

      expect(sent).toEqual(['url=/accepted', 'url=/current', 'url=/next']);
      expect(matomoInitializer.initializeTracker).toHaveBeenCalledTimes(1);
    });

    it('should keep consent changes in order when they happen before Matomo has loaded', () => {
      service.init();
      routerPageView('/landing');
      consent(true);
      consent(false);
      routerPageView('/declined');
      routerPageView('/current');
      consent(true);
      runQueue();

      expect(sent).toEqual(['url=/landing', 'url=/current']);
    });

    it('should not load Matomo without a tracker URL and site ID', () => {
      [['false', '1'], ['true', '']].forEach(([enabled, siteId]) => {
        configureMatomo(enabled, siteId);
        service.init();
        consent(true);
      });
      environment.matomo = { trackerUrl: '' };
      configService.findByPropertyName.withArgs(MATOMO_TRACKER_URL).and.returnValue(createFailedRemoteDataObject$());
      configureMatomo();
      service.init();
      consent(true);

      expect(matomoInitializer.initializeTracker).not.toHaveBeenCalled();
      expect(matomoTracker.trackPageView).not.toHaveBeenCalled();
    });

    it('should track without consent when the consent popup is disabled', () => {
      environment.info = { ...environment.info, enableCookieConsentPopup: false };
      orejimeService.getSavedPreferences.and.returnValue(of({ matomo: false }));
      service.init();
      routerPageView('/items/current');
      runQueue();

      expect(matomoInitializer.initializeTracker).toHaveBeenCalled();
      expect(sent).toEqual(['url=/items/current']);
    });

    it('should add the visitor id to a download link only while the visitor consents', async () => {
      const url = 'http://example.com/';
      matomoTracker.getVisitorId.and.returnValue(Promise.resolve('12345'));
      service.init();

      expect(await firstValueFrom(service.appendVisitorId(url))).toBe(url);

      consent(true);

      expect(await firstValueFrom(service.appendVisitorId(url))).toBe('http://example.com/?trackerId=12345');

      consent(false);

      expect(await firstValueFrom(service.appendVisitorId(url))).toBe(url);
    });

    describe('appendVisitorIdToDownload', () => {
      const url = 'http://example.com/';
      let result: string;

      beforeEach(() => {
        result = undefined;
        matomoTracker.getVisitorId.and.returnValue(Promise.resolve('12345'));
        service.init();
      });

      const download = () => service.appendVisitorIdToDownload(url).subscribe((value: string) => result = value);

      it('should wait for Matomo to load and add the visitor id', fakeAsync(() => {
        consent(true);
        download();
        tick(500);

        expect(result).toBeUndefined();

        service.markAsLoaded();
        tick();

        expect(result).toBe('http://example.com/?trackerId=12345');
      }));

      it('should not hold a download without consent', () => {
        download();

        expect(result).toBe(url);
      });

      it('should not hold a download when Matomo cannot be loaded', () => {
        consent(true);
        service.markAsError();
        download();

        expect(result).toBe(url);
      });

      it('should not hold a download when Matomo is disabled and the visitor consents', () => {
        configService.findByPropertyName.withArgs(MATOMO_ENABLED).and.returnValue(
          createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: ['false'] })));
        const disabledService = TestBed.runInInjectionContext(() => new MatomoService(TestBed.inject(EnvironmentInjector)));
        disabledService.init();
        disabledService.changeMatomoConsent(true);

        disabledService.appendVisitorIdToDownload(url).subscribe((value: string) => result = value);

        expect(result).toBe(url);
      });

      it('should not hold a download when Matomo is disabled and its other settings are still loading', () => {
        configService.findByPropertyName.withArgs(MATOMO_ENABLED).and.returnValue(
          createSuccessfulRemoteDataObject$(Object.assign(new ConfigurationProperty(), { values: ['false'] })));
        configService.findByPropertyName.withArgs(MATOMO_SITE_ID).and.returnValue(new Subject<RemoteData<ConfigurationProperty>>());
        const disabledService = TestBed.runInInjectionContext(() => new MatomoService(TestBed.inject(EnvironmentInjector)));
        disabledService.init();
        disabledService.changeMatomoConsent(true);

        disabledService.appendVisitorIdToDownload(url).subscribe((value: string) => result = value);

        expect(result).toBe(url);
      });

      it('should not hold a download longer than a second when Matomo does not load', fakeAsync(() => {
        consent(true);
        download();
        tick(1000);

        expect(result).toBe(url);
      }));

      it('should not hold a download longer than a second when Matomo does not answer', fakeAsync(() => {
        matomoTracker.getVisitorId.and.returnValue(new Promise(() => undefined));
        consent(true);
        service.markAsLoaded();
        download();
        tick(1000);

        expect(result).toBe(url);
      }));
    });
  });

  describe('per-item custom dimension', () => {
    const handle = 'https://hdl.handle.net/123456789/1';
    let previousMatomoConfig;

    beforeEach(() => {
      previousMatomoConfig = environment.matomo;
      environment.matomo = { trackerUrl: '', dimensionId: 7 };
      service.matomoTracker = matomoTracker;
    });

    afterEach(() => {
      environment.matomo = previousMatomoConfig;
    });

    it('should report the item handle as the value of the configured dimension', () => {
      service.setItemHandle(handle);

      service.applyItemCustomDimension();

      expect(matomoTracker.setCustomDimension).toHaveBeenCalledWith(7, handle);
    });

    it('should report the item handle before the tracker has been initialised', () => {
      service.matomoTracker = undefined;
      service.setItemHandle(handle);

      service.applyItemCustomDimension();

      expect(matomoTracker.setCustomDimension).toHaveBeenCalledWith(7, handle);
    });

    it('should clear the dimension on a page that has no item handle', () => {
      service.applyItemCustomDimension();

      expect(matomoTracker.setCustomDimension).not.toHaveBeenCalled();
      expect(matomoTracker.deleteCustomDimension).toHaveBeenCalledWith(7);
    });

    it('should not attribute the next page view to the previous item', () => {
      service.setItemHandle(handle);
      service.applyItemCustomDimension();

      service.applyItemCustomDimension();

      expect(matomoTracker.deleteCustomDimension).toHaveBeenCalledWith(7);
    });

    it('should be applied by the router interceptor on the same service instance', () => {
      spyOn(service, 'applyItemCustomDimension');

      TestBed.runInInjectionContext(() => matomoItemDimensionInterceptor());

      expect(service.applyItemCustomDimension).toHaveBeenCalled();
    });

    it('should send nothing when dimensionId is not configured', () => {
      environment.matomo = { trackerUrl: '' };
      service.setItemHandle(handle);

      expect(() => service.applyItemCustomDimension()).not.toThrow();

      expect(matomoTracker.setCustomDimension).not.toHaveBeenCalled();
      expect(matomoTracker.deleteCustomDimension).not.toHaveBeenCalled();
    });
  });

});

describe('matomoPageUrlProvider', () => {
  let tracker: jasmine.SpyObj<MatomoTracker>;
  let router: Router;

  beforeEach(() => {
    tracker = jasmine.createSpyObj('MatomoTracker', ['setDocumentTitle', 'setCustomUrl', 'trackPageView', 'setReferrerUrl', 'enableLinkTracking']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideMatomo({ mode: 'deferred' }, withRouter(), withPageUrlProvider(matomoPageUrlProvider)),
        { provide: MatomoTracker, useValue: tracker },
        { provide: APP_BASE_HREF, useValue: '/repository/' },
      ],
    });
    router = TestBed.inject(Router);
  });

  // The page URL ngx-matomo sends after the navigation
  const trackedUrl = (navigate: () => Promise<boolean>): string => {
    void navigate();
    tick();
    return tracker.setCustomUrl.calls.mostRecent().args[0];
  };

  it('should keep the base href and the URLs without a token', fakeAsync(() => {
    expect(trackedUrl(() => router.navigateByUrl('/search?query=x'))).toBe('/repository/search?query=x');
    expect(trackedUrl(() => router.navigateByUrl('/items/x/request-a-copy?bitstream=y'))).toBe('/repository/items/x/request-a-copy?bitstream=y');
    expect(trackedUrl(() => router.navigateByUrl('/register'))).toBe('/repository/register');
    expect(trackedUrl(() => router.navigateByUrl('/search?query=accessToken=abc'))).toBe('/repository/search?query=accessToken%3Dabc');
  }));

  it('should mask a token in the query, also for the referrer of the next page view', fakeAsync(() => {
    expect(trackedUrl(() => router.navigateByUrl('/items/x?accessToken=a%2Bb&dtoken=def'))).toBe('/repository/items/x?accessToken=***&dtoken=***');
    expect(tracker.setReferrerUrl).toHaveBeenCalledWith('/repository/items/x?accessToken=***&dtoken=***');
    expect(trackedUrl(() => router.navigateByUrl('/items/x?ACCESSTOKEN=abc'))).toBe('/repository/items/x?ACCESSTOKEN=***');
    expect(trackedUrl(() => router.navigateByUrl('/login/auth-failed?netid=abc'))).toBe('/repository/login/auth-failed?netid=***');
  }));

  it('should mask a token in the path', fakeAsync(() => {
    expect(trackedUrl(() => router.navigateByUrl('/forgot/abc'))).toBe('/repository/forgot/***');
    expect(trackedUrl(() => router.navigateByUrl('/request-a-copy/abc/grant'))).toBe('/repository/request-a-copy/***/grant');
    expect(trackedUrl(() => router.navigateByUrl('/register/abc'))).toBe('/repository/register/***');
    expect(trackedUrl(() => router.navigateByUrl('/external-login/abc'))).toBe('/repository/external-login/***');
    expect(trackedUrl(() => router.navigateByUrl('/review-account/abc'))).toBe('/repository/review-account/***');
  }));

  it('should mask tokens in the redirect of the end user agreement page', fakeAsync(() => {
    const redirect = (url: string) => () => router.navigate(['/info/end-user-agreement'], { queryParams: { redirect: encodeURIComponent(url) } });

    expect(trackedUrl(redirect('/items/x?accessToken=a+b&x=1'))).toBe('/repository/info/end-user-agreement?redirect=%252Fitems%252Fx%253FaccessToken%253D***%2526x%253D1');
    expect(trackedUrl(redirect('/request-a-copy/abc/grant'))).toBe('/repository/info/end-user-agreement?redirect=%252Frequest-a-copy%252F***%252Fgrant');
  }));
});
