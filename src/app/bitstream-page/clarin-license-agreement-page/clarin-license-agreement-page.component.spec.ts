import { Location } from '@angular/common';
import {
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ComponentFixture,
  fakeAsync,
  flushMicrotasks,
  TestBed,
} from '@angular/core/testing';
import {
  NavigationEnd,
  Router,
} from '@angular/router';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import {
  of,
  Subject,
} from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { RemoteDataBuildService } from '../../core/cache/builders/remote-data-build.service';
import { BundleDataService } from '../../core/data/bundle-data.service';
import { ClarinLicenseResourceMappingService } from '../../core/data/clarin/clarin-license-resource-mapping-data.service';
import { ClarinUserMetadataDataService } from '../../core/data/clarin/clarin-user-metadata.service';
import { ClarinUserRegistrationDataService } from '../../core/data/clarin/clarin-user-registration.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { ItemDataService } from '../../core/data/item-data.service';
import { buildPaginatedList } from '../../core/data/paginated-list.model';
import { RequestService } from '../../core/data/request.service';
import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { NativeWindowService } from '../../core/services/window.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { ClarinLicense } from '../../core/shared/clarin/clarin-license.model';
import { ClarinLicenseRequiredInfo } from '../../core/shared/clarin/clarin-license.resource-type';
import { ClarinUserMetadata } from '../../core/shared/clarin/clarin-user-metadata.model';
import { FileService } from '../../core/shared/file.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import { HtmlContentService } from '../../shared/html-content.service';
import { getMockRemoteDataBuildService } from '../../shared/mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../shared/mocks/request.service.mock';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { NotificationsServiceStub } from '../../shared/testing/notifications-service.stub';
import { MatomoService } from '../../statistics/matomo.service';
import { ClarinLicenseAgreementPageComponent } from './clarin-license-agreement-page.component';

describe('ClarinLicenseAgreementPageComponent', () => {
  let component: ClarinLicenseAgreementPageComponent;
  let fixture: ComponentFixture<ClarinLicenseAgreementPageComponent>;

  function userMetadata(entries: { metadataKey: string, metadataValue: string }[]) {
    return buildPaginatedList(null, entries.map(entry => Object.assign(new ClarinUserMetadata(), {
      type: ClarinUserMetadata.type,
      ...entry,
    })));
  }

  const emptyList$ = () => createSuccessfulRemoteDataObject$(buildPaginatedList(null, []));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ClarinLicenseAgreementPageComponent,
        TranslateModule.forRoot(),
      ],
      providers: [
        { provide: ClarinLicenseResourceMappingService, useValue: jasmine.createSpyObj('clarinLicenseResourceMappingService', { searchBy: emptyList$() }) },
        { provide: ConfigurationDataService, useValue: jasmine.createSpyObj('configurationDataService', { findByPropertyName: createSuccessfulRemoteDataObject$({ values: ['help@example.org'] }) }) },
        { provide: BundleDataService, useValue: jasmine.createSpyObj('bundleDataService', ['findById']) },
        { provide: ClarinUserRegistrationDataService, useValue: jasmine.createSpyObj('clarinUserRegistrationDataService', { searchBy: emptyList$() }) },
        { provide: ClarinUserMetadataDataService, useValue: jasmine.createSpyObj('clarinUserMetadataDataService', { searchBy: emptyList$() }) },
        { provide: ItemDataService, useValue: jasmine.createSpyObj('itemDataService', { searchBy: emptyList$() }) },
        { provide: AuthService, useValue: jasmine.createSpyObj('authService', { isAuthenticated: of(false), getAuthenticatedUserFromStore: of(undefined) }) },
        { provide: HardRedirectService, useValue: jasmine.createSpyObj('hardRedirectService', ['redirect', 'getCurrentRoute']) },
        { provide: HtmlContentService, useValue: jasmine.createSpyObj('htmlContentService', { getHmtlContentByPathAndLocale: Promise.resolve('') }) },
        { provide: FileService, useValue: jasmine.createSpyObj('fileService', { retrieveFileDownloadLink: of('file-link') }) },
        { provide: MatomoService, useValue: { appendVisitorIdToDownload: (url: string) => of(url) } },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: RequestService, useValue: getMockRequestService() },
        { provide: RemoteDataBuildService, useValue: getMockRemoteDataBuildService() },
        { provide: HALEndpointService, useValue: new HALEndpointServiceStub('root-url') },
        { provide: Router, useValue: jasmine.createSpyObj('router', { navigate: Promise.resolve(true), navigateByUrl: Promise.resolve(true), currentNavigation: null }) },
        { provide: Location, useValue: jasmine.createSpyObj('location', ['back']) },
        { provide: NativeWindowService, useValue: { nativeWindow: { location: { href: '' } } } },
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClarinLicenseAgreementPageComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getMetadataValueByKey', () => {
    it('should return the value stored under that key', () => {
      component.userMetadata$.next(userMetadata([
        { metadataKey: 'NAME', metadataValue: 'Jan Novak' },
        { metadataKey: 'COUNTRY', metadataValue: 'CZ' },
      ]));

      expect(component.getMetadataValueByKey('COUNTRY')).toEqual('CZ');
    });

    it('should return an empty string for an unknown key', () => {
      component.userMetadata$.next(userMetadata([{ metadataKey: 'NAME', metadataValue: 'Jan Novak' }]));

      expect(component.getMetadataValueByKey('ADDRESS')).toEqual('');
    });
  });

  describe('setMetadataValue', () => {
    it('should overwrite the value of an existing key without adding an entry', () => {
      component.userMetadata$.next(userMetadata([{ metadataKey: 'NAME', metadataValue: 'old' }]));

      component.setMetadataValue('NAME', 'new');

      expect(component.userMetadata$.value.page.length).toEqual(1);
      expect(component.getMetadataValueByKey('NAME')).toEqual('new');
    });

    it('should append an entry for a key that is not there yet', () => {
      component.userMetadata$.next(userMetadata([{ metadataKey: 'NAME', metadataValue: 'Jan Novak' }]));

      component.setMetadataValue('COUNTRY', 'CZ');

      expect(component.userMetadata$.value.page.length).toEqual(2);
      expect(component.getMetadataValueByKey('COUNTRY')).toEqual('CZ');
      expect(component.getMetadataValueByKey('NAME')).toEqual('Jan Novak');
    });
  });

  describe('accept', () => {
    let requestService;
    let hardRedirectService;

    beforeEach(() => {
      requestService = TestBed.inject(RequestService);
      hardRedirectService = TestBed.inject(HardRedirectService);
      (TestBed.inject(HALEndpointService) as any).getRootHref = () => 'root-url';
      (TestBed.inject(Router) as any).routerState = { snapshot: { url: '/bitstreams/bitstream-uuid/download' } };
      spyOn(TestBed.inject(RemoteDataBuildService), 'buildFromRequestUUID')
        .and.returnValue(of(createSuccessfulRemoteDataObject('download-token')));
      component.bitstream$ = of(Object.assign(new Bitstream(), {
        uuid: 'bitstream-uuid',
        _links: { content: { href: 'content-link' } },
      }));
      component.ipAddress$.next('127.0.0.1');
      component.requiredInfo$.next([]);
    });

    /**
     * The url of the request that stored the user metadata.
     */
    function manageUrl(): string {
      return requestService.send.calls.mostRecent().args[0].href;
    }

    it('should send the access token to the server and download with both tokens', fakeAsync(() => {
      component.accessToken = 'a+b';

      component.accept();
      flushMicrotasks();

      expect(manageUrl()).toEqual('root-url/core/clarinusermetadata/manage?bitstreamUUID=bitstream-uuid&accessToken=a%2Bb');
      expect(hardRedirectService.redirect).toHaveBeenCalledWith('file-link?dtoken=download-token&accessToken=a%2Bb');
    }));

    it('should add the Matomo visitor id to the file url', fakeAsync(() => {
      spyOn(TestBed.inject(MatomoService), 'appendVisitorIdToDownload').and.callFake((url: string) => of(url + '&trackerId=12345'));

      component.accept();
      flushMicrotasks();

      expect(hardRedirectService.redirect).toHaveBeenCalledWith('file-link?dtoken=download-token&trackerId=12345');
    }));

    it('should download with only the dtoken without an access token', fakeAsync(() => {
      component.accept();
      flushMicrotasks();

      expect(manageUrl()).toEqual('root-url/core/clarinusermetadata/manage?bitstreamUUID=bitstream-uuid');
      expect(hardRedirectService.redirect).toHaveBeenCalledWith('file-link?dtoken=download-token');
    }));

    // the second address is the one in the e-mail with the link
    ['/items/item-uuid/download/zip', '/items/item-uuid/download'].forEach((url) => {
      it(`should download all files of the item after signing on ${url}`, fakeAsync(() => {
        (TestBed.inject(Router) as any).routerState = { snapshot: { url } };
        (hardRedirectService.getCurrentRoute as jasmine.Spy).and.returnValue('/repository' + url);
        component.item$.next(Object.assign(new Item(), { uuid: 'item-uuid', metadata: {} }));

        component.accept();
        flushMicrotasks();

        expect(manageUrl()).toEqual('root-url/core/clarinusermetadata/manage/zip?itemUUID=item-uuid');
        expect(hardRedirectService.redirect).toHaveBeenCalledOnceWith(`/repository${url}?dtoken=download-token`);
      }));
    });

    it('should keep the access token on the page for all files', fakeAsync(() => {
      const url = '/items/item-uuid/download/zip?accessToken=a%2Bb';
      (TestBed.inject(Router) as any).routerState = { snapshot: { url } };
      (hardRedirectService.getCurrentRoute as jasmine.Spy).and.returnValue('/repository' + url);
      component.item$.next(Object.assign(new Item(), { uuid: 'item-uuid', metadata: {} }));
      component.accessToken = 'a+b';

      component.accept();
      flushMicrotasks();

      expect(hardRedirectService.redirect)
        .toHaveBeenCalledOnceWith('/repository/items/item-uuid/download/zip?dtoken=download-token&accessToken=a%2Bb');
    }));

    it('should download one file on the old `/bitstream` address too', fakeAsync(() => {
      (TestBed.inject(Router) as any).routerState = { snapshot: { url: '/bitstream/bitstream-uuid/download' } };

      component.accept();
      flushMicrotasks();

      expect(manageUrl()).toEqual('root-url/core/clarinusermetadata/manage?bitstreamUUID=bitstream-uuid');
      expect(hardRedirectService.redirect).toHaveBeenCalledOnceWith('file-link?dtoken=download-token');
    }));

    describe('when the user came from a page of this app', () => {
      let router;
      let location;
      let nativeWindow;

      beforeEach(() => {
        router = TestBed.inject(Router);
        router.lastSuccessfulNavigation = { id: 1, trigger: 'imperative', previousNavigation: {} };
        router.events = new Subject();
        location = TestBed.inject(Location);
        nativeWindow = TestBed.inject(NativeWindowService).nativeWindow;
        component.item$.next(Object.assign(new Item(), { uuid: 'item-uuid', metadata: {} }));
      });

      const goBackAndDownload = () => {
        component.accept();
        flushMicrotasks();
        expect(location.back).toHaveBeenCalledTimes(1);
        router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));
        flushMicrotasks();
      };

      it('should go back to that page and download the signed file', fakeAsync(() => {
        goBackAndDownload();

        expect(nativeWindow.location.href).toEqual('file-link?dtoken=download-token');
      }));

      it('should not let the user agree again before the page is left', fakeAsync(() => {
        component.accept();
        flushMicrotasks();
        expect(component.isLoading.value).toBeTrue();

        router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));
        flushMicrotasks();
        expect(component.isLoading.value).toBeFalse();
      }));

      it('should not take the user back when they went to another page before the answer of the server', fakeAsync(() => {
        const answer$ = new Subject<any>();
        (TestBed.inject(RemoteDataBuildService).buildFromRequestUUID as jasmine.Spy).and.returnValue(answer$);

        component.accept();
        router.currentNavigation.and.returnValue({ id: 2, trigger: 'imperative', previousNavigation: {} });
        router.routerState = { snapshot: { url: '/home' } };
        answer$.next(createSuccessfulRemoteDataObject('download-token'));
        flushMicrotasks();

        expect(location.back).not.toHaveBeenCalled();
        expect(nativeWindow.location.href).toEqual('file-link?dtoken=download-token');
      }));

      it('should go back to that page and download all signed files', fakeAsync(() => {
        router.routerState = { snapshot: { url: '/items/item-uuid/download/zip' } };
        (hardRedirectService.getCurrentRoute as jasmine.Spy).and.returnValue('/repository/items/item-uuid/download/zip');

        goBackAndDownload();

        // in place of the item, so Back does not open the item twice
        expect(hardRedirectService.redirect).toHaveBeenCalledOnceWith('/repository/items/item-uuid/download/zip?dtoken=download-token');
      }));
    });

    /**
     * The body of the request that stored the user metadata.
     */
    function sentMetadata(): ClarinUserMetadata[] {
      return requestService.send.calls.mostRecent().args[0].body;
    }

    function requiredInfo(...names: string[]): ClarinLicenseRequiredInfo[] {
      return names.map(name => Object.assign(new ClarinLicenseRequiredInfo(), { name }));
    }

    function loadLicense(payload: { id: number, requiredInfo?: ClarinLicenseRequiredInfo[] } | undefined) {
      component.requiredInfo$.next(null);
      const mapping = { clarinLicense: createSuccessfulRemoteDataObject$(payload) };
      (TestBed.inject(ClarinLicenseResourceMappingService).searchBy as jasmine.Spy)
        .and.returnValue(createSuccessfulRemoteDataObject$(buildPaginatedList(null, [mapping])));

      (component as any).loadResourceMappingAndClarinLicense();
    }

    function expectOnlyIpSent() {
      expect(component.requiredInfo$.value).toEqual([]);

      component.accept();
      flushMicrotasks();

      expect(TestBed.inject(NotificationsService).error)
        .not.toHaveBeenCalledWith('clarin.license.agreement.notification.error.required.info');
      expect(requestService.send).toHaveBeenCalledTimes(1);
      const metadata = requestService.send.calls.any() ? sentMetadata() : [];
      expect(metadata.map(entry => [entry.metadataKey, entry.metadataValue])).toEqual([['IP', '127.0.0.1']]);
    }

    it('should send only the IP when the loaded licence has null requiredInfo', fakeAsync(() => {
      loadLicense({ id: 1, requiredInfo: null });
      expectOnlyIpSent();
    }));

    it('should send only the IP when the loaded licence omits requiredInfo', fakeAsync(() => {
      loadLicense({ id: 1 });
      expectOnlyIpSent();
    }));

    it('should report the load error and send nothing when the licence payload is missing', fakeAsync(() => {
      loadLicense(undefined);
      expect(component.requiredInfo$.value).toBeNull();
      expect(component.error$.value).toContain('Cannot load the License');

      component.accept();
      flushMicrotasks();

      expect(requestService.send).not.toHaveBeenCalled();
    }));

    it('should send nothing and keep the stored metadata while the licence requirements are still loading', fakeAsync(() => {
      component.userMetadata$.next(userMetadata([{ metadataKey: 'NAME', metadataValue: 'Jane Tester' }]));
      component.requiredInfo$.next(null);

      component.accept();
      flushMicrotasks();

      expect(requestService.send).not.toHaveBeenCalled();
      expect(component.userMetadata$.value.page.map(entry => [entry.metadataKey, entry.metadataValue]))
        .toEqual([['NAME', 'Jane Tester']]);
      expect(TestBed.inject(NotificationsService).error)
        .toHaveBeenCalledWith('clarin.license.agreement.notification.error.required.info');
    }));

    it('should preserve stored metadata when preparing the licence request', fakeAsync(() => {
      component.userMetadata$.next(userMetadata([
        { metadataKey: 'NAME', metadataValue: 'Jane Tester' },
        { metadataKey: 'COUNTRY', metadataValue: 'CZ' },
        { metadataKey: 'IP', metadataValue: '198.51.100.7' },
      ]));
      component.requiredInfo$.next(requiredInfo('NAME'));

      component.accept();
      flushMicrotasks();

      expect(sentMetadata().map(entry => [entry.metadataKey, entry.metadataValue]))
        .toEqual([['NAME', 'Jane Tester'], ['IP', '127.0.0.1']]);
      expect(component.userMetadata$.value.page.map(entry => [entry.metadataKey, entry.metadataValue]))
        .toEqual([['NAME', 'Jane Tester'], ['COUNTRY', 'CZ'], ['IP', '198.51.100.7']]);
    }));

    it('should send the IP when an anonymous user has no user metadata', fakeAsync(() => {
      component.userMetadata$.next(null);
      component.requiredInfo$.next([]);

      component.accept();
      flushMicrotasks();

      expect(sentMetadata().map(entry => [entry.metadataKey, entry.metadataValue])).toEqual([['IP', '127.0.0.1']]);
    }));

    it('should send the IP when the user metadata list is empty', fakeAsync(() => {
      component.userMetadata$.next(userMetadata([]));
      component.requiredInfo$.next([]);

      component.accept();
      flushMicrotasks();

      expect(sentMetadata().map(entry => entry.metadataKey)).toEqual(['IP']);
    }));

    it('should send only the keys the licence requires, plus the current IP', fakeAsync(() => {
      component.userMetadata$.next(userMetadata([
        { metadataKey: 'NAME', metadataValue: 'Jane Tester' },
        { metadataKey: 'COUNTRY', metadataValue: 'CZ' },
        { metadataKey: 'IP', metadataValue: '198.51.100.7' },
      ]));
      component.requiredInfo$.next(requiredInfo('NAME'));

      component.accept();
      flushMicrotasks();

      expect(sentMetadata().map(entry => [entry.metadataKey, entry.metadataValue]))
        .toEqual([['NAME', 'Jane Tester'], ['IP', '127.0.0.1']]);
    }));

    it('should take a value of only spaces as empty', fakeAsync(() => {
      component.userMetadata$.next(userMetadata([{ metadataKey: 'NAME', metadataValue: '  ' }]));
      component.requiredInfo$.next(requiredInfo('NAME'));

      component.accept();
      flushMicrotasks();

      expect(requestService.send).not.toHaveBeenCalled();
    }));

    it('should allow an empty ORGANIZATION but block an empty REQUIRED_ORGANIZATION', fakeAsync(() => {
      component.userMetadata$.next(null);

      component.requiredInfo$.next(requiredInfo('ORGANIZATION'));
      component.accept();
      flushMicrotasks();
      expect(requestService.send).toHaveBeenCalled();

      requestService.send.calls.reset();
      component.userMetadata$.next(null);
      component.requiredInfo$.next(requiredInfo('REQUIRED_ORGANIZATION'));
      component.accept();
      flushMicrotasks();
      expect(requestService.send).not.toHaveBeenCalled();
    }));

    describe('when the request fails', () => {
      function failWith(statusCode: number, ...requiredInfoNames: string[]) {
        (TestBed.inject(RemoteDataBuildService).buildFromRequestUUID as jasmine.Spy)
          .and.returnValue(of(createFailedRemoteDataObject('error', statusCode)));
        component.clarinLicense$.next(Object.assign(new ClarinLicense(), { requiredInfo: requiredInfo(...requiredInfoNames) }));
        spyOn(TestBed.inject(TranslateService), 'instant').and.callFake((key: string) => key);

        component.accept();
        flushMicrotasks();

        return TestBed.inject(NotificationsService).error as jasmine.Spy;
      }

      it('should say that the e-mail was not sent when the licence mails the link', fakeAsync(() => {
        expect(failWith(500, 'SEND_TOKEN')).toHaveBeenCalledOnceWith('clarin.license.agreement.notification.cannot.send.email');
      }));

      it('should say that the e-mail was not sent when there is no address for it', fakeAsync(() => {
        expect(failWith(400, 'SEND_TOKEN')).toHaveBeenCalledOnceWith('clarin.license.agreement.notification.cannot.send.email');
      }));

      it('should let the user agree again', fakeAsync(() => {
        failWith(500, 'NAME');
        expect(component.isLoading.value).toBeFalse();
      }));

      it('should not mention an e-mail when the user may not download', fakeAsync(() => {
        expect(failWith(401, 'SEND_TOKEN')).toHaveBeenCalledOnceWith('clarin-license-agreement-page.download-error');
      }));

      it('should not mention an e-mail when the licence mails nothing', fakeAsync(() => {
        expect(failWith(500, 'NAME')).toHaveBeenCalledOnceWith('clarin-license-agreement-page.download-error');
      }));
    });

    describe('when the download link goes by e-mail', () => {
      let router;

      beforeEach(() => {
        router = TestBed.inject(Router);
        (TestBed.inject(RemoteDataBuildService).buildFromRequestUUID as jasmine.Spy)
          .and.returnValue(of(createSuccessfulRemoteDataObject('checkEmail')));
        component.item$.next(Object.assign(new Item(), { uuid: 'item-uuid', metadata: {} }));
      });

      it('should go back to the item page with the access token', fakeAsync(() => {
        component.accessToken = 'a+b';

        component.accept();
        flushMicrotasks();

        expect(router.navigate).toHaveBeenCalledWith(['/items/item-uuid'], { queryParams: { accessToken: 'a+b' } });
        expect(hardRedirectService.redirect).not.toHaveBeenCalled();
      }));

      it('should go back to the item page without a query without an access token', fakeAsync(() => {
        component.accept();
        flushMicrotasks();

        expect(router.navigate).toHaveBeenCalledWith(['/items/item-uuid'], { queryParams: {} });
      }));

      it('should let the user agree again when the item page does not open', fakeAsync(() => {
        router.navigate.and.resolveTo(false);

        component.accept();
        expect(component.isLoading.value).toBeTrue();

        flushMicrotasks();
        expect(component.isLoading.value).toBeFalse();
      }));
    });
  });

  describe('the notice that the link comes by e-mail', () => {
    function loadLicense(...requiredInfoNames: string[]) {
      const license = Object.assign(new ClarinLicense(), { requiredInfo: requiredInfoNames.map(name => ({ name })) });
      (TestBed.inject(ClarinLicenseResourceMappingService).searchBy as jasmine.Spy).and.returnValue(
        createSuccessfulRemoteDataObject$(buildPaginatedList(null, [{ clarinLicense: createSuccessfulRemoteDataObject$(license) }])));
      component.bitstream$ = of(Object.assign(new Bitstream(), { uuid: 'bitstream-uuid' }));
      fixture.detectChanges();
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('.bg-clarin-blue').closest('.row[hidden]');
    }

    it('should stay on the page, without an input for SEND_TOKEN', () => {
      expect(loadLicense('SEND_TOKEN', 'NAME')).toBeNull();
      expect(component.requiredInfo$.value.map(info => info.name)).toEqual(['NAME']);
    });

    it('should not be there for another licence', () => {
      expect(loadLicense('NAME')).not.toBeNull();
      expect(component.requiredInfo$.value.map(info => info.name)).toEqual(['NAME']);
    });
  });
});
