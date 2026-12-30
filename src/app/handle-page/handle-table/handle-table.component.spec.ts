import {
  APP_BASE_HREF,
  CommonModule,
} from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import {
  provideRouter,
  Router,
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
  BehaviorSubject,
  of,
  Subject,
} from 'rxjs';

import { HandleDataService } from '../../core/data/handle-data.service';
import {
  buildPaginatedList,
  PaginatedList,
} from '../../core/data/paginated-list.model';
import { RemoteData } from '../../core/data/remote-data';
import { RequestService } from '../../core/data/request.service';
import { Handle } from '../../core/handle/handle.model';
import { ITEM } from '../../core/handle/handle.resource-type';
import { PaginationService } from '../../core/pagination/pagination.service';
import { PageInfo } from '../../core/shared/page-info.model';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { NotificationsServiceStub } from '../../shared/testing/notifications-service.stub';
import { PaginationServiceStub } from '../../shared/testing/pagination-service.stub';
import {
  getHandleTableModulePath,
  HANDLE_TABLE_EDIT_HANDLE_PATH,
} from '../handle-page-routing-paths';
import { HandleTableComponent } from './handle-table.component';
import {
  defaultPagination,
  paginationID,
} from './handle-table-pagination';

const selectedHandleId = 1;
const otherHandleId = 47;

const successfulResponse = {
  response: {
    statusCode: 200,
  },
};

const mockHandle = Object.assign(new Handle(), {
  id: selectedHandleId,
  handle: '123456',
  resourceTypeID: ITEM,
  url: 'handle.url',
  resourceId: 'a43666e5-d477-4957-8e63-74baf6955d97',
  _links: {
    self: {
      href: 'url.123456',
    },
  },
});

// A second row on the same page: the delete and edit paths must leave this handle alone.
const otherMockHandle = Object.assign(new Handle(), {
  id: otherHandleId,
  handle: '654321',
  resourceTypeID: ITEM,
  url: 'other.handle.url',
  resourceId: 'd6d5e2b4-6f1a-4a4c-93b1-2f0a2ee8c8b1',
  _links: {
    self: {
      href: 'url.654321',
    },
  },
});

const mockHandleRD$ = createSuccessfulRemoteDataObject$(
  buildPaginatedList(new PageInfo(), [mockHandle, otherMockHandle]));

/**
 * The test for testing HandleTableComponent.
 */
describe('HandleTableComponent', () => {
  let component: HandleTableComponent;
  let fixture: ComponentFixture<HandleTableComponent>;

  let handleDataService: HandleDataService;
  let requestService: RequestService;
  let notificationService: NotificationsServiceStub;
  let paginationService: PaginationServiceStub;

  beforeEach(async () => {
    notificationService = new NotificationsServiceStub();
    paginationService = new PaginationServiceStub();
    handleDataService = jasmine.createSpyObj('handleDataService', {
      findAll: mockHandleRD$,
      getLinkPath: of(''),
    });
    requestService = jasmine.createSpyObj('requestService', {
      send: of('response'),
      getByUUID: of(successfulResponse),
      generateRequestId: of('123456'),
    });

    await TestBed.configureTestingModule({
      imports: [
        CommonModule,
        ReactiveFormsModule,
        TranslateModule.forRoot(),
        HandleTableComponent,
      ],
      providers: [
        { provide: RequestService, useValue: requestService },
        { provide: HandleDataService, useValue: handleDataService },
        provideRouter([]),
        { provide: APP_BASE_HREF, useValue: '/repository/' },
        { provide: PaginationService, useValue: paginationService },
        { provide: NotificationsService, useValue: notificationService },
      ],
    })
      .overrideComponent(HandleTableComponent, {
        remove: { imports: [PaginationComponent] },
        add: { schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();
    spyOn(TestBed.inject(Router), 'navigate');
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HandleTableComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize handleRoute', () => {
    (component as HandleTableComponent).ngOnInit();
    expect((component as HandleTableComponent).handleRoute).toEqual(getHandleTableModulePath());
  });

  it('should initialize paginationOptions', () => {
    (component as HandleTableComponent).ngOnInit();
    expect((component as HandleTableComponent).options).toEqual(defaultPagination);
  });

  it('should onInit should initialize handle table data', () => {
    (component as HandleTableComponent).ngOnInit();
    expect((component as any).handleDataService.findAll).toHaveBeenCalled();
    expect((component as HandleTableComponent).handlesRD$).not.toBeNull();
  });

  it('should let a long URL wrap inside the table', () => {
    fixture.detectChanges();

    const link: HTMLElement = fixture.nativeElement.querySelector(`#handle-row-${selectedHandleId} a[href="${mockHandle.url}"]`);
    expect(link.classList).toContain('text-break');
  });

  it('should scroll only the table sideways, not the pager and the buttons', () => {
    fixture.detectChanges();

    const scrolled: HTMLElement = fixture.nativeElement.querySelector('.table-responsive');
    expect(Array.from(scrolled.children).map((child) => child.tagName)).toEqual(['TABLE']);
  });

  it('should link the resource under the base path of the UI', () => {
    fixture.detectChanges();

    const link: HTMLElement = fixture.nativeElement.querySelector(`#handle-row-${selectedHandleId} a[href$="${mockHandle.resourceId}"]`);
    expect(link.getAttribute('href')).toBe(`/repository/items/${mockHandle.resourceId}`);
  });

  it('should update handles in pageChange', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).onPageChange();
    expect((component as any).handleDataService.findAll).toHaveBeenCalled();
    expect((component as HandleTableComponent).handlesRD$).not.toBeNull();
  });

  it('should move the paginator back to page 1 without a new history entry when a search starts', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).searchOption = (component as HandleTableComponent).handleOption;
    (component as HandleTableComponent).searchQuery = mockHandle.handle;
    (component as HandleTableComponent).searchHandles();

    expect(paginationService.updateRoute).toHaveBeenCalledWith(paginationID, { page: 1 }, {}, false, { replaceUrl: true });
    expect((component as any).handleDataService.findAll).toHaveBeenCalledWith(
      jasmine.objectContaining({ currentPage: 1 }), false);
  });

  it('should load page 1 when a cleared search is submitted on a later page', () => {
    paginationService.getCurrentPagination.and.returnValue(of({ ...defaultPagination, currentPage: 2 }));
    component.ngOnInit();
    component.searchOption = component.handleOption;
    component.searchQuery = '';

    component.searchHandles();

    expect((handleDataService.findAll as jasmine.Spy).calls.mostRecent().args[0].currentPage).toBe(1);
  });

  const searchOnPage = (currentPage: number) => {
    const pagination$ = new BehaviorSubject({ ...defaultPagination, currentPage });
    paginationService.getCurrentPagination.and.returnValue(pagination$);
    (handleDataService.findAll as jasmine.Spy).and.callFake((options) =>
      createSuccessfulRemoteDataObject$(buildPaginatedList(new PageInfo(), [options.currentPage === 2 ? otherMockHandle : mockHandle])));
    component.ngOnInit();
    component.searchOption = component.handleOption;
    component.searchQuery = mockHandle.handle;
    component.searchHandles();
    return pagination$;
  };

  it('should load the selected page of the search results', () => {
    const pagination$ = searchOnPage(1);

    component.onPageChange();
    pagination$.next({ ...defaultPagination, currentPage: 2 });

    expect((handleDataService.findAll as jasmine.Spy).calls.mostRecent().args[0].currentPage).toBe(2);
    expect(component.handlesRD$.value.payload.page).toEqual([otherMockHandle]);
  });

  it('should request page 1 only once when the route catches up with a search', () => {
    const pagination$ = searchOnPage(2);
    (handleDataService.findAll as jasmine.Spy).calls.reset();

    pagination$.next({ ...defaultPagination, currentPage: 1 });

    expect(handleDataService.findAll).not.toHaveBeenCalled();
    expect(component.handlesRD$.value.payload.page).toEqual([mockHandle]);
    expect(component.isLoading).toBeFalse();
  });

  it('should follow route page changes after the search reset', () => {
    const pagination$ = searchOnPage(2);
    expect((handleDataService.findAll as jasmine.Spy).calls.mostRecent().args[0].currentPage).toBe(1);

    pagination$.next({ ...defaultPagination, currentPage: 1 });
    pagination$.next({ ...defaultPagination, currentPage: 2 });

    expect((handleDataService.findAll as jasmine.Spy).calls.mostRecent().args[0].currentPage).toBe(2);
    expect(component.handlesRD$.value.payload.page).toEqual([otherMockHandle]);
  });

  it('should not let a load that is still running overwrite the rows of a newer search', () => {
    const firstLoad$ = new Subject<RemoteData<PaginatedList<Handle>>>();
    const searchResult = createSuccessfulRemoteDataObject(buildPaginatedList(new PageInfo(), [otherMockHandle]));
    (handleDataService.findAll as jasmine.Spy).and.returnValues(firstLoad$, of(searchResult));

    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).searchOption = (component as HandleTableComponent).handleOption;
    (component as HandleTableComponent).searchQuery = otherMockHandle.handle;
    (component as HandleTableComponent).searchHandles();
    firstLoad$.next(createSuccessfulRemoteDataObject(buildPaginatedList(new PageInfo(), [mockHandle])));

    expect((component as HandleTableComponent).handlesRD$.value.payload.page).toEqual([otherMockHandle]);
  });

  describe('while a handle is being deleted', () => {
    let request$: Subject<any>;
    let loadTable: jasmine.Spy;

    beforeEach(() => {
      request$ = new Subject<any>();
      (requestService.getByUUID as jasmine.Spy).and.returnValue(request$);
      component.ngOnInit();
      loadTable = spyOn(component, 'getAllHandles');
      component.switchSelectedHandle(selectedHandleId);
      component.deleteHandles();
    });

    it('should load the table and report the result once, only after the server deleted the handle', () => {
      request$.next(undefined);
      expect(loadTable).not.toHaveBeenCalled();
      expect(component.selectedHandle).toBe(selectedHandleId);

      request$.next({ response: { statusCode: 204 } });
      request$.next({ response: { statusCode: 204 } });

      expect(loadTable).toHaveBeenCalledTimes(1);
      expect(notificationService.success).toHaveBeenCalledTimes(1);
      expect(component.selectedHandle).toBeNull();
    });

    it('should keep the rows and the selection when the delete fails', () => {
      request$.next({ response: { statusCode: 500, errorMessage: 'error' } });

      expect(loadTable).not.toHaveBeenCalled();
      expect(notificationService.error).toHaveBeenCalledTimes(1);
      expect(component.selectedHandle).toBe(selectedHandleId);
      expect(component.isLoading).toBeFalse();
    });

    it('should not send another delete before the first one ends', () => {
      component.deleteHandles();
      expect(requestService.send).toHaveBeenCalledTimes(1);

      request$.next({ response: { statusCode: 500, errorMessage: 'error' } });
      component.deleteHandles();

      expect(requestService.send).toHaveBeenCalledTimes(2);
    });

    it('should keep a handle that was selected in the meantime', () => {
      component.switchSelectedHandle(otherHandleId);

      request$.next({ response: { statusCode: 204 } });

      expect(component.selectedHandle).toBe(otherHandleId);
    });

    it('should not load the table when the page is left', () => {
      component.ngOnDestroy();

      expect(request$.observed).toBeFalse();
    });
  });

  describe('when the table is loaded again around a delete', () => {
    let request$: Subject<any>;
    let findAll: jasmine.Spy;

    beforeEach(() => {
      request$ = new Subject<any>();
      (requestService.getByUUID as jasmine.Spy).and.returnValue(request$);
      findAll = handleDataService.findAll as jasmine.Spy;
      component.ngOnInit();
      component.switchSelectedHandle(selectedHandleId);
    });

    it('should not read the old list for a search during the delete', () => {
      component.deleteHandles();
      findAll.calls.reset();
      component.searchOption = component.handleOption;
      component.searchHandles();
      expect(findAll).not.toHaveBeenCalled();

      request$.next({ response: { statusCode: 204 } });

      expect(findAll).toHaveBeenCalledTimes(1);
      expect(component.isLoading).toBeFalse();
    });

    it('should run the search after a failed delete', () => {
      component.deleteHandles();
      findAll.calls.reset();
      component.searchOption = component.handleOption;
      component.searchHandles();

      request$.next({ response: { statusCode: 500, errorMessage: 'error' } });

      expect(findAll).toHaveBeenCalledTimes(1);
    });

    it('should open the previous page when the last row of a page is deleted', () => {
      const pagination$ = new BehaviorSubject({ ...defaultPagination, currentPage: 2 });
      paginationService.getCurrentPagination.and.returnValue(pagination$);
      findAll.and.returnValue(createSuccessfulRemoteDataObject$(buildPaginatedList(new PageInfo(), [mockHandle])));
      component.getAllHandles();
      paginationService.updateRoute.calls.reset();

      component.deleteHandles();
      request$.next({ response: { statusCode: 204 } });

      expect(paginationService.updateRoute).toHaveBeenCalledWith(paginationID, { page: 1 }, {}, false, { replaceUrl: true });
    });

    it('should end the loading and show the error when the list cannot be loaded', () => {
      findAll.and.returnValue(createFailedRemoteDataObject$('list error', 500));

      component.getAllHandles();

      expect(component.isLoading).toBeFalse();
      expect(notificationService.error).toHaveBeenCalledTimes(1);
      expect(() => component.redirectWithHandleParams()).not.toThrow();
    });
  });

  it('should not allow to have two or more selected handles', () => {
    const firstId = 1;
    const secondId = 2;

    expect((component as HandleTableComponent).selectedHandle).toBeNull();

    (component as HandleTableComponent).switchSelectedHandle(firstId);
    expect((component as HandleTableComponent).selectedHandle).toBe(firstId);

    (component as HandleTableComponent).switchSelectedHandle(secondId);
    expect((component as HandleTableComponent).selectedHandle).toBe(secondId);
    expect((component as HandleTableComponent).selectedHandle).not.toBe(firstId);
  });

  it('should redirect with selected handle', () => {
    // load handles to the table
    (component as HandleTableComponent).ngOnInit();
    // select handle
    (component as HandleTableComponent).switchSelectedHandle(selectedHandleId);
    // redirect
    (component as HandleTableComponent).redirectWithHandleParams();

    const handleRoute = (component as HandleTableComponent).handleRoute;
    const routingParamObject = {
      queryParams: {
        id: selectedHandleId,
        _selflink: mockHandle._links.self.href,
        handle: mockHandle.handle,
        url: mockHandle.url,
        currentPage: (component as any).options.currentPage,
        resourceType: mockHandle.resourceTypeID,
        resourceId: mockHandle.resourceId,
      },
    };
    // should unselect
    expect((component as any).router.navigate).toHaveBeenCalledWith([handleRoute, HANDLE_TABLE_EDIT_HANDLE_PATH],
      routingParamObject);
    expect((component as HandleTableComponent).selectedHandle).toBeNull();
  });

  it('should not delete handle when is no handle selected', () => {
    (component as HandleTableComponent).deleteHandles();
    expect((component as any).requestService.send).not.toHaveBeenCalled();
  });

  it('should delete selected handle', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).switchSelectedHandle(selectedHandleId);
    (component as HandleTableComponent).deleteHandles();

    expect((component as any).requestService.send).toHaveBeenCalled();
  });

  it('should delete only the selected handle and no other handle on the page', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).switchSelectedHandle(selectedHandleId);
    (component as HandleTableComponent).deleteHandles();

    const sendSpy = (component as any).requestService.send;
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy.calls.mostRecent().args[0].href).toBe(mockHandle._links.self.href);
  });

  it('should delete the selected handle when it is not the first row on the page', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).switchSelectedHandle(otherHandleId);
    (component as HandleTableComponent).deleteHandles();

    const sendSpy = (component as any).requestService.send;
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy.calls.mostRecent().args[0].href).toBe(otherMockHandle._links.self.href);
  });

  it('should redirect only for the selected handle and no other handle on the page', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).switchSelectedHandle(selectedHandleId);
    (component as HandleTableComponent).redirectWithHandleParams();

    const navigateSpy = (component as any).router.navigate;
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy.calls.mostRecent().args[1].queryParams.id).toBe(selectedHandleId);
    expect(navigateSpy.calls.mostRecent().args[1].queryParams._selflink).toBe(mockHandle._links.self.href);
  });

  it('should redirect for the selected handle when it is not the first row on the page', () => {
    (component as HandleTableComponent).ngOnInit();
    (component as HandleTableComponent).switchSelectedHandle(otherHandleId);
    (component as HandleTableComponent).redirectWithHandleParams();

    const navigateSpy = (component as any).router.navigate;
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy.calls.mostRecent().args[1].queryParams.id).toBe(otherHandleId);
    expect(navigateSpy.calls.mostRecent().args[1].queryParams._selflink).toBe(otherMockHandle._links.self.href);
  });
});
