import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import {
  TranslateLoader,
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import {
  of,
  throwError,
} from 'rxjs';
import {
  EpicHandleDataService,
  EpicHandleResponse,
} from 'src/app/core/data/epic-handle-data.service';
import { EpicHandle } from 'src/app/core/epicHandle/models/epic-handle.model';
import { PaginationService } from 'src/app/core/pagination/pagination.service';
import { PageInfo } from 'src/app/core/shared/page-info.model';
import { ThemedLoadingComponent } from 'src/app/shared/loading/themed-loading.component';
import { getMockTranslateService } from 'src/app/shared/mocks/translate.service.mock';
import { TranslateLoaderMock } from 'src/app/shared/mocks/translate-loader.mock';
import { NotificationsService } from 'src/app/shared/notifications/notifications.service';
import { PaginationComponent } from 'src/app/shared/pagination/pagination.component';
import {
  createFailedRemoteDataObject,
  createNoContentRemoteDataObject,
  createNoContentRemoteDataObject$,
  createPendingRemoteDataObject,
} from 'src/app/shared/remote-data.utils';
import { PaginationServiceStub } from 'src/app/shared/testing/pagination-service.stub';

import { EpicHandleTableComponent } from './epic-handle-table.component';

describe('EpicHandleTableComponent', () => {
  let component: EpicHandleTableComponent;
  let fixture: ComponentFixture<EpicHandleTableComponent>;
  let epicHandleDataService: jasmine.SpyObj<EpicHandleDataService>;
  let notificationsService: jasmine.SpyObj<NotificationsService>;
  let router: jasmine.SpyObj<Router>;
  let translateService: TranslateService;
  let activatedRoute: any;
  let paginationService;
  let modalService: jasmine.SpyObj<NgbModal>;
  const mockHandles: EpicHandle[] =  [
    {
      id: '11148/TEST-001',
      url: 'http://example1.com',
    },
    {
      id: '11148/TEST-002',
      url: 'http://example2.com',
    },
  ] as EpicHandle[];

  const mockResponse: EpicHandleResponse = {
    payload: {
      page : mockHandles,
      pageInfo: {
        elementsPerPage: 10,
        totalElements: 2,
        totalPages: 1,
        currentPage: 1,
      } as PageInfo,
    },
  };
  beforeEach(async () => {
    const epicHandleDataServiceSpy = jasmine.createSpyObj('EpicHandleDataService', ['findAll', 'deleteByHandleId', 'findByPrefixAndSuffix']);
    const notificationsSpy = jasmine.createSpyObj('NotificationsService', ['success', 'error']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    translateService = getMockTranslateService();
    activatedRoute = {
      queryParams: of({ prefix: '11148' }),
    };
    paginationService = new PaginationServiceStub();
    modalService = jasmine.createSpyObj('NgbModal', ['open']);
    await TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot({
          loader: {
            provide: TranslateLoader,
            useClass: TranslateLoaderMock,
          },
        }),
        EpicHandleTableComponent,
      ],
      providers: [
        { provide: EpicHandleDataService, useValue: epicHandleDataServiceSpy },
        { provide: NotificationsService, useValue: notificationsSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: activatedRoute },
        { provide: PaginationService, useValue: paginationService },
        { provide: NgbModal, useValue: modalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(EpicHandleTableComponent, {
        remove: { imports: [PaginationComponent, ThemedLoadingComponent] },
      })
      .compileComponents();
    epicHandleDataService = TestBed.inject(EpicHandleDataService) as jasmine.SpyObj<EpicHandleDataService>;
    translateService = TestBed.inject(TranslateService) as jasmine.SpyObj<TranslateService>;
    notificationsService = TestBed.inject(NotificationsService) as jasmine.SpyObj<NotificationsService>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    fixture = TestBed.createComponent(EpicHandleTableComponent);
    component = fixture.componentInstance;
    // make findAll return the mockResponse by default
    epicHandleDataService.findAll.and.returnValue(of(mockResponse));
    // epicHandleDataService.deleteByHandleId && (epicHandleDataService.deleteByHandleId as jasmine.Spy).and.returnValue(of({ hasSucceeded: true, statusCode: 204 }));
    if (epicHandleDataService.deleteByHandleId) {
      (epicHandleDataService.deleteByHandleId as jasmine.Spy).and.returnValue(createNoContentRemoteDataObject$());
    }
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Initialization', () => {
    it('should redirect to prefix page if no prefix in localStorage', () => {
      // simulate no prefix in query params
      activatedRoute.queryParams = of({});
      const f = TestBed.createComponent(EpicHandleTableComponent);
      f.detectChanges();

      expect(router.navigate).toHaveBeenCalledWith(['/epic-handle-table/prefix']);
    });

    it('should load handles on init', () => {
      fixture.detectChanges();

      expect(epicHandleDataService.findAll).toHaveBeenCalled();
    });

    it('should initialize pagination options', () => {
      fixture.detectChanges();

      expect(component.options).toBeDefined();
      expect(component.options.pageSize).toBe(10);
      expect(component.options.currentPage).toBe(1);
    });
  });

  describe('getAllHandles', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should fetch handles successfully', (done) => {
      component.getAllHandles();

      setTimeout(() => {
        component.handlesRD$.subscribe(result => {
          expect(result.payload.page.length).toBe(2);
          expect(component.isLoading).toBe(false);
          done();
        });
      }, 100);
    });

    it('should handle error when loading handles', (done) => {
      epicHandleDataService.findAll.and.returnValue(throwError(() => ({ error: 'Error' })));

      component.getAllHandles();

      setTimeout(() => {
        expect(component.isLoading).toBe(false);
        expect(notificationsService.error).toHaveBeenCalledWith(null, 'epic-handle-table.notify.error.load-failed');
        done();
      }, 100);
    });

    it('should reset pagination when search query changes', () => {
      component.searchQuery = 'example.com';
      // make findAll return a response with totalElements so totalElements would be set
      epicHandleDataService.findAll.and.returnValue(of(mockResponse));
      component.getAllHandles();

      expect(component.options.currentPage).toBe(1);
      // since findAll returns totalElements, totalElements shouldn't be null after fetch
      expect(component.totalElements).toBe(2);
    });

    it('should include URL pattern in API call when searching', () => {
      component.searchQuery = 'example.com';
      component.getAllHandles();

      // The method uses combineLatest and scan, which triggers the call
      // Check that findAll was called with the search query
      const calls = epicHandleDataService.findAll.calls.all();
      const callWithSearchTerm = calls.find(call => call.args[2] === 'example.com');
      expect(callWithSearchTerm).toBeDefined();
      expect(callWithSearchTerm.args[0]).toEqual(jasmine.any(Object));
      expect(callWithSearchTerm.args[1]).toBe('11148');
      expect(callWithSearchTerm.args[2]).toBe('example.com');
    });
  });

  describe('Search Functionality', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should trigger search on searchHandles()', () => {
      spyOn(component, 'getAllHandles');
      component.searchQuery = 'test';

      component.searchHandles();

      expect(component.getAllHandles).toHaveBeenCalled();
    });

    it('should clear search and reset', () => {
      spyOn(component, 'getAllHandles');
      component.searchQuery = 'test';
      component.totalElements = 10;

      component.clearSearch();

      expect(component.searchQuery).toBe('');
      expect(component.totalElements).toBeNull();
      expect(component.getAllHandles).toHaveBeenCalled();
    });
  });

  describe('Selection Management', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should select handle', () => {
      component.switchSelectedHandle('11148/TEST-001');

      expect(component.selectedHandle).toBe('11148/TEST-001');
    });

    it('should unselect handle when clicking same handle', () => {
      component.selectedHandle = '11148/TEST-001';

      component.switchSelectedHandle('11148/TEST-001');

      expect(component.selectedHandle).toBeNull();
    });

    it('should switch selection to different handle', () => {
      component.selectedHandle = '11148/TEST-001';

      component.switchSelectedHandle('11148/TEST-002');

      expect(component.selectedHandle).toBe('11148/TEST-002');
    });
  });

  describe('Navigation', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should navigate to new handle page', () => {
      component.redirectToNewHandle();

      expect(router.navigate).toHaveBeenCalledWith(
        ['/epic-handle-table', 'new-epic-handle'],
        { queryParams: { currentPage: 1, prefix: '11148' } },
      );
    });

    it('should navigate to edit page with selected handle', (done) => {
      component.handlesRD$.next(mockResponse);
      component.selectedHandle = '11148/TEST-001';

      component.redirectToEditHandle();

      setTimeout(() => {
        expect(router.navigate).toHaveBeenCalledWith(
          ['/epic-handle-table', 'edit-epic-handle'],
          jasmine.objectContaining({
            queryParams: jasmine.objectContaining({
              id: '11148/TEST-001',
            }),
          }),
        );
        done();
      }, 100);
    });

    it('should not navigate to edit when no handle selected', () => {
      component.selectedHandle = null;

      component.redirectToEditHandle();

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to prefix page on changePrefix', () => {
      component.changePrefix();
      expect(router.navigate).toHaveBeenCalledWith(['/epic-handle-table/prefix']);
    });
  });

  describe('Delete Functionality', () => {
    beforeEach(() => {
      fixture.detectChanges();
      // the request is still running when the first value arrives
      epicHandleDataService.deleteByHandleId.and.returnValue(of(
        createPendingRemoteDataObject(),
        createNoContentRemoteDataObject(),
      ));
    });

    it('should not delete when no handle selected', () => {
      component.selectedHandle = null;

      component.deleteHandle();

      expect(epicHandleDataService.deleteByHandleId).not.toHaveBeenCalled();
    });

    it('should delete handle immediately when selected', (done) => {
      spyOn(component, 'getAllHandles');
      component.selectedHandle = '11148/TEST-001';

      component.deleteHandle();

      setTimeout(() => {
        expect(epicHandleDataService.deleteByHandleId).toHaveBeenCalledWith('11148/TEST-001');
        expect(notificationsService.success).toHaveBeenCalled();
        expect(notificationsService.error).not.toHaveBeenCalled();
        expect(component.getAllHandles).toHaveBeenCalled();
        done();
      }, 100);
    });

    it('should handle delete error', (done) => {
      epicHandleDataService.deleteByHandleId.and.returnValue(throwError(() => ({ error: 'Error' })));
      component.selectedHandle = '11148/TEST-001';

      component.deleteHandle();

      setTimeout(() => {
        expect(notificationsService.error).toHaveBeenCalled();
        expect(component.isLoading).toBe(false);
        done();
      }, 100);
    });

    [
      { answer: false, deleted: 0 },
      { answer: true, deleted: 1 },
    ].forEach(({ answer, deleted }) => {
      it(`should ask before it deletes, the answer is ${answer}`, () => {
        modalService.open.and.returnValue({ componentInstance: { response: of(answer) } } as any);
        component.selectedHandle = '11148/TEST-001';
        component.isLoading = false;
        fixture.detectChanges();

        fixture.nativeElement.querySelector('.btn-danger').click();

        expect(modalService.open).toHaveBeenCalledTimes(1);
        expect(epicHandleDataService.deleteByHandleId).toHaveBeenCalledTimes(deleted);
      });
    });

    it('should show why the ePIC service did not delete the handle', () => {
      epicHandleDataService.deleteByHandleId.and.returnValue(of(createFailedRemoteDataObject('The login was refused', 502)));
      component.selectedHandle = '11148/TEST-001';

      component.deleteHandle();

      expect(notificationsService.error).toHaveBeenCalledWith('epic-handle-table.delete-handle.notify.error', 'The login was refused');
      expect(component.isLoading).toBe(false);
    });
  });

  describe('Go to PID', () => {
    it('should use the prefix that the user typed', () => {
      fixture.detectChanges();
      epicHandleDataService.findByPrefixAndSuffix.and.returnValue(of({ id: '21.T11148/TEST-001', url: 'http://example3.com' } as any));
      component.pidQuery = '21.T11148/TEST-001';

      component.goToPID();

      expect(epicHandleDataService.findByPrefixAndSuffix).toHaveBeenCalledWith('21.T11148', 'TEST-001');
      expect(router.navigate).toHaveBeenCalledWith(
        ['/epic-handle-table', 'edit-epic-handle'],
        { queryParams: { id: '21.T11148/TEST-001', url: 'http://example3.com', prefix: '21.T11148' } },
      );
    });

    it('should not send a request when the prefix has characters that change the address', () => {
      fixture.detectChanges();
      ['11148?a/TEST-001', '11148#a/TEST-001', '11148%2Fa/TEST-001'].forEach((pid) => {
        component.pidQuery = pid;
        component.goToPID();
      });

      expect(epicHandleDataService.findByPrefixAndSuffix).not.toHaveBeenCalled();
      expect(notificationsService.error).toHaveBeenCalledWith(null, 'epic-handle-table.pid.invalid');
    });

    it('should show a translated message for a PID that does not exist', () => {
      fixture.detectChanges();
      epicHandleDataService.findByPrefixAndSuffix.and.returnValue(throwError(() => ({ status: 404, error: { status: 404, message: 'Epic handle not found' } })));
      component.pidQuery = '11148/NO-SUCH';

      component.goToPID();

      expect(notificationsService.error).toHaveBeenCalledWith(null, 'epic-handle-table.pid.notfound');
    });
  });

  describe('Pagination', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call getAllHandles on page change', () => {
      spyOn(component, 'getAllHandles');

      component.onPageChange();

      expect(component.getAllHandles).toHaveBeenCalled();
    });
  });
});
