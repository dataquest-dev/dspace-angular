import {
  CommonModule,
  Location,
} from '@angular/common';
import { ApplicationRef } from '@angular/core';
import {
  ComponentFixture,
  fakeAsync,
  flushMicrotasks,
  TestBed,
  tick,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
  EMPTY,
  of,
  Subject,
} from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { RemoteDataBuildService } from '../../core/cache/builders/remote-data-build.service';
import { ObjectCacheService } from '../../core/cache/object-cache.service';
import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { BitstreamFormatDataService } from '../../core/data/bitstream-format-data.service';
import { AuthorizationDataService } from '../../core/data/feature-authorization/authorization-data.service';
import { RequestService } from '../../core/data/request.service';
import { RestRequest } from '../../core/data/rest-request.model';
import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { MISSING_LICENSE_AGREEMENT_EXCEPTION } from '../../core/shared/clarin/constants';
import { FileService } from '../../core/shared/file.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import { getMockRemoteDataBuildService } from '../../shared/mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../shared/mocks/request.service.mock';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { NotificationsServiceStub } from '../../shared/testing/notifications-service.stub';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { MatomoService } from '../../statistics/matomo.service';
import { ClarinZipDownloadPageComponent } from './clarin-zip-download-page.component';

describe('ClarinZipDownloadPageComponent', () => {
  let component: ClarinZipDownloadPageComponent;
  let fixture: ComponentFixture<ClarinZipDownloadPageComponent>;

  let authService: AuthService;
  let fileService: FileService;
  let authorizationService: AuthorizationDataService;
  let hardRedirectService: HardRedirectService;
  let activatedRoute;
  let router;
  let requestService: RequestService;
  let halService: HALEndpointService;
  let rdbService: RemoteDataBuildService;
  let bitstreamService: BitstreamDataService;
  let bitstreamFormatService: BitstreamFormatDataService;
  let objectCache: ObjectCacheService;
  let notificationService: NotificationsServiceStub;

  let bitstream: Bitstream;

  const url = 'fake-bitstream-url';
  const bitstreamFormatHref = 'rest-api/bitstreamformats';

  beforeEach(async () => {
    authService = jasmine.createSpyObj('authService', {
      isAuthenticated: of(true),
      setRedirectUrl: {},
    });
    authorizationService = jasmine.createSpyObj('authorizationSerivice', {
      isAuthorized: of(true),
    });

    fileService = jasmine.createSpyObj('fileService', {
      retrieveFileDownloadLink: of('content-url-with-headers'),
    });

    hardRedirectService = jasmine.createSpyObj('fileService', {
      redirect: {},
    });
    bitstream = Object.assign(new Bitstream(), {
      uuid: 'bitstreamUuid',
      _links: {
        content: { href: 'bitstream-content-link' },
        self: { href: 'bitstream-self-link' },
      },
    });

    activatedRoute = {
      data: of({
        bitstream: createSuccessfulRemoteDataObject(
          bitstream,
        ),
      }),
    };

    router = jasmine.createSpyObj('router', { navigateByUrl: Promise.resolve(true), currentNavigation: null });

    requestService = getMockRequestService();
    halService = Object.assign(new HALEndpointServiceStub(url));
    rdbService = getMockRemoteDataBuildService();
    objectCache = jasmine.createSpyObj('objectCache', {
      remove: jasmine.createSpy('remove'),
    });
    bitstreamFormatService = jasmine.createSpyObj('bistreamFormatService', {
      getBrowseEndpoint: of(bitstreamFormatHref),
    });

    bitstreamService = new BitstreamDataService(requestService, rdbService, objectCache, halService, null, bitstreamFormatService, null, null);
    spyOn(bitstreamService, 'findAllByItemAndBundleName').and.returnValue(EMPTY);
    notificationService = new NotificationsServiceStub();

    await TestBed.configureTestingModule({
      imports: [CommonModule, TranslateModule.forRoot(), ClarinZipDownloadPageComponent],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRoute },
        { provide: Router, useValue: router },
        { provide: AuthorizationDataService, useValue: authorizationService },
        { provide: AuthService, useValue: authService },
        { provide: FileService, useValue: fileService },
        { provide: HardRedirectService, useValue: hardRedirectService },
        { provide: NotificationsService, useValue: notificationService },
        { provide: RequestService, useValue: requestService },
        { provide: HALEndpointService, useValue: halService },
        { provide: RemoteDataBuildService, useValue: rdbService },
        { provide: BitstreamDataService, useValue: bitstreamService },
        { provide: BitstreamFormatDataService, useValue: bitstreamFormatService },
        { provide: ObjectCacheService, useValue: objectCache },
        { provide: MatomoService, useValue: { appendVisitorIdToDownload: (link: string) => of(link) } },
      ],
    })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ClarinZipDownloadPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('for an item with two files', () => {
    const files = ['first', 'second'].map((uuid: string) => Object.assign(new Bitstream(), {
      uuid,
      _links: { content: { href: `${uuid}-content` }, self: { href: `${uuid}-self` } },
    }));
    const zipLink = `${url}/core/items/item-uuid/allzip?handleId=123456789/1`;

    let requests: RestRequest[];
    let refusedFile: string;

    /** The server refuses the ZIP when it refuses one of its files. Its answer for an allowed file is not JSON. */
    const respond = (requestId: string) => {
      const href = requests.find((request: RestRequest) => request.uuid === requestId).href;
      const isZip = href.includes('/allzip');
      if (refusedFile && (isZip || href.includes(refusedFile))) {
        return createFailedRemoteDataObject$(MISSING_LICENSE_AGREEMENT_EXCEPTION, 401);
      }
      return isZip ? createSuccessfulRemoteDataObject$(null) : createFailedRemoteDataObject$('Http failure during parsing', 200);
    };

    const openPage = (queryParams = {}) => {
      activatedRoute.data = of({
        dso: createSuccessfulRemoteDataObject(Object.assign(new Item(), { uuid: 'item-uuid', handle: '123456789/1', metadata: {} })),
      });
      activatedRoute.snapshot = { queryParams };
      component.ngOnInit();
    };

    beforeEach(() => {
      requests = [];
      refusedFile = null;
      let lastId = 0;
      (requestService.generateRequestId as jasmine.Spy).and.callFake(() => `request-${++lastId}`);
      (requestService.send as jasmine.Spy).and.callFake((request: RestRequest) => requests.push(request));
      spyOn(rdbService as any, 'buildFromRequestUUID').and.callFake(respond);
      (authorizationService.isAuthorized as jasmine.Spy).and.callFake((feature, href: string) =>
        of(!refusedFile || !href.includes(refusedFile)));
      (bitstreamService.findAllByItemAndBundleName as jasmine.Spy)
        .and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList(files)));
      spyOn(component, 'redirectToContent');
    });

    it('should download the ZIP when all files are allowed', fakeAsync(() => {
      openPage();
      tick();

      expect(requests.map((request: RestRequest) => request.href)).toEqual([zipLink, `${url}/authrn/first`]);
      expect(component.redirectToContent).toHaveBeenCalledOnceWith(`${zipLink}&content-url-with-headers`);
    }));

    it('should open the item when the link was opened directly', fakeAsync(() => {
      openPage();
      flushMicrotasks();

      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/items/item-uuid', { replaceUrl: true });
    }));

    it('should not take the user back when they went to another page before the answer of the server', () => {
      const files$ = new Subject();
      (bitstreamService.findAllByItemAndBundleName as jasmine.Spy).and.returnValue(files$);
      spyOnProperty(TestBed.inject(ApplicationRef), 'isStable').and.returnValue(of(true));
      const goBack = spyOn(TestBed.inject(Location), 'back');
      router.events = new Subject();
      router.lastSuccessfulNavigation = { id: 1, trigger: 'imperative', previousNavigation: {} };
      component = TestBed.createComponent(ClarinZipDownloadPageComponent).componentInstance;
      spyOn(component, 'redirectToContent');

      openPage();
      router.currentNavigation.and.returnValue({ id: 2, trigger: 'imperative', previousNavigation: {} });
      files$.next(createSuccessfulRemoteDataObject(createPaginatedList(files)));

      expect(goBack).not.toHaveBeenCalled();
      expect(component.redirectToContent).toHaveBeenCalledTimes(1);
    });

    it('should show the license of the second file when only that one is not agreed', (done) => {
      refusedFile = 'second';
      openPage();

      expect(component.redirectToContent).not.toHaveBeenCalled();
      expect(component.downloadStatus.value).toBe(MISSING_LICENSE_AGREEMENT_EXCEPTION);
      component.bitstream$.subscribe((file: Bitstream) => {
        expect(file.uuid).toBe('second');
        done();
      });
    });

    it('should check the files with the download token', () => {
      refusedFile = 'second';
      openPage({ dtoken: 'token' });

      expect(requests[0].href).toBe(`${zipLink}&dtoken=token`);
      expect(requests[1].href).toBe(`${url}/authrn/first?dtoken=token`);
      expect(requests[2].href).toBe(`${url}/authrn/second?dtoken=token`);
    });
  });
});
