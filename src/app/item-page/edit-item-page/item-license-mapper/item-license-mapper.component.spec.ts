import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  NEVER,
  Observable,
  of,
  Subject,
} from 'rxjs';
import { map } from 'rxjs/operators';

import { RemoteDataBuildService } from '../../../core/cache/builders/remote-data-build.service';
import { ClarinLicenseDataService } from '../../../core/data/clarin/clarin-license-data.service';
import { ItemDataService } from '../../../core/data/item-data.service';
import { RequestService } from '../../../core/data/request.service';
import { ClarinLicense } from '../../../core/shared/clarin/clarin-license.model';
import { HALEndpointService } from '../../../core/shared/hal-endpoint.service';
import { Item } from '../../../core/shared/item.model';
import { getMockRemoteDataBuildService } from '../../../shared/mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../../shared/mocks/request.service.mock';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../../../shared/testing/hal-endpoint-service.stub';
import { NotificationsServiceStub } from '../../../shared/testing/notifications-service.stub';
import { createPaginatedList } from '../../../shared/testing/utils.test';
import { ItemLicenseMapperComponent } from './item-license-mapper.component';

/**
 * The page with the tabs uses the OnPush strategy
 */
@Component({
  selector: 'ds-test-parent',
  template: '<ds-item-license-mapper></ds-item-license-mapper>',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ItemLicenseMapperComponent,
  ],
})
class TestParentComponent {
}

describe('ItemLicenseMapperComponent', () => {
  let component: ItemLicenseMapperComponent;
  let fixture: ComponentFixture<ItemLicenseMapperComponent>;

  const mockItem = Object.assign(new Item(), {
    id: 'fake-id',
    uuid: 'fake-uuid',
    handle: 'fake/handle',
    lastModified: '2018',
    isWithdrawn: true,
    metadata: {
      'dspace.entity.type': [
        { value: 'Person' },
      ],
      'dc.rights': [
        { value: 'Current license' },
      ],
    },
    _links: {
      self: { href: 'fake-item-selflink' },
    },
  });

  let routeStub: any;
  let clarinLicenseService: ClarinLicenseDataService;
  let halService: HALEndpointService;
  let requestService: RequestService;
  let rdbService: RemoteDataBuildService;
  let itemService: jasmine.SpyObj<ItemDataService>;
  let notificationsService: NotificationsServiceStub;

  routeStub = {
    parent: {
      data: of({
        dso: createSuccessfulRemoteDataObject(mockItem),
      }),
    },
  };
  halService = Object.assign(new HALEndpointServiceStub('fake-url'));
  rdbService = getMockRemoteDataBuildService();

  beforeEach(async () => {
    clarinLicenseService = jasmine.createSpyObj('clarinLicenseService', {
      findAll: of(createSuccessfulRemoteDataObject(createPaginatedList([]))),
      findById: NEVER,
      searchBy: of(createSuccessfulRemoteDataObject(createPaginatedList([]))),
    });
    requestService = getMockRequestService();
    itemService = jasmine.createSpyObj('itemService', { invalidateByHref: of(true) });
    notificationsService = new NotificationsServiceStub();
    await TestBed.configureTestingModule({
      imports: [CommonModule, FormsModule, RouterTestingModule.withRoutes([]), TranslateModule.forRoot(), NgbModule, NoopAnimationsModule, ItemLicenseMapperComponent],
      providers: [
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: ClarinLicenseDataService, useValue: clarinLicenseService },
        { provide: HALEndpointService, useValue: halService },
        { provide: RequestService, useValue: requestService },
        { provide: ItemDataService, useValue: itemService },
        { provide: RemoteDataBuildService, useValue: rdbService },
        { provide: NotificationsService, useValue: notificationsService },
      ],
    })
      .compileComponents();

    fixture = TestBed.createComponent(ItemLicenseMapperComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have a button to remove the license', () => {
    spyOn(component, 'removeLicense');
    fixture.nativeElement.querySelector('.alert-info button').click();

    expect(component.removeLicense).toHaveBeenCalled();
  });

  describe('load error', () => {
    const errorMessage = () => fixture.nativeElement.querySelector('ds-error');
    const init = () => {
      fixture = TestBed.createComponent(ItemLicenseMapperComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    it('should not be shown when the licenses are loaded', () => {
      expect(errorMessage()).toBeNull();
    });

    it('should be shown when the list of licenses cannot be loaded', () => {
      (clarinLicenseService.findAll as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$());
      init();
      expect(errorMessage()).not.toBeNull();
    });

    it('should be shown when the current license cannot be loaded', () => {
      (clarinLicenseService.searchBy as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$());
      init();
      expect(errorMessage()).not.toBeNull();
    });

    it('should not be shown for an item without a license', () => {
      spyOn(mockItem, 'firstMetadataValue').and.returnValue(undefined);
      (clarinLicenseService.searchBy as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$());
      init();
      expect(clarinLicenseService.searchBy).toHaveBeenCalledTimes(1);
      expect(errorMessage()).toBeNull();
    });

    ['findAll', 'searchBy'].forEach((request) => {
      it(`should be shown when ${request} fails after the page is rendered`, () => {
        const response$ = new Subject<any>();
        clarinLicenseService[request].and.returnValue(response$);
        const parent = TestBed.createComponent(TestParentComponent);
        parent.detectChanges();

        createFailedRemoteDataObject$().subscribe((licensesRD) => response$.next(licensesRD));
        parent.detectChanges();

        expect(parent.nativeElement.querySelector('ds-error')).not.toBeNull();
      });
    });

    it('should be shown when the attached license cannot be loaded, until another one is', () => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createSuccessfulRemoteDataObject$<any>({}));
      const license = Object.assign(new ClarinLicense(), { id: 5, name: 'New license' });
      (clarinLicenseService.findById as jasmine.Spy).and.returnValues(createFailedRemoteDataObject$(), createSuccessfulRemoteDataObject$(license));

      component.selectedLicenseId = 5;
      component.updateLicense();
      fixture.detectChanges();
      expect(errorMessage()).not.toBeNull();

      component.selectedLicenseId = 5;
      component.updateLicense();
      fixture.detectChanges();
      expect(errorMessage()).toBeNull();
    });

    it('should disappear when the license that could not be loaded is removed', () => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createSuccessfulRemoteDataObject$<any>({}));
      (clarinLicenseService.searchBy as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$());
      init();

      component.removeLicense();
      component.updateLicense();
      fixture.detectChanges();

      expect(errorMessage()).toBeNull();
    });

    it('should disappear when the list of licenses is loaded on the second try', () => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createFailedRemoteDataObject$());
      (clarinLicenseService.findAll as jasmine.Spy).and.returnValues(createFailedRemoteDataObject$(), createSuccessfulRemoteDataObject$(createPaginatedList([])));
      init();

      component.removeLicense();
      component.updateLicense();
      fixture.detectChanges();

      expect(clarinLicenseService.findAll).toHaveBeenCalledTimes(3);
      expect(errorMessage()).toBeNull();
    });

    [
      { state: 'is loaded', response: createSuccessfulRemoteDataObject(createPaginatedList([])) },
      { state: 'cannot be loaded', response: createFailedRemoteDataObject() },
    ].forEach(({ state, response }) => {
      it(`should not come back when the first list of licenses ${state} after the second one`, () => {
        const licenses = [new ClarinLicense()];
        const first$ = new Subject<any>();
        spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createFailedRemoteDataObject$());
        (clarinLicenseService.findAll as jasmine.Spy).and.returnValues(first$, createSuccessfulRemoteDataObject$(createPaginatedList(licenses)));
        init();

        component.removeLicense();
        component.updateLicense();
        first$.next(response);
        fixture.detectChanges();

        expect(component.allLicenses.value).toEqual(licenses);
        expect(errorMessage()).toBeNull();
      });
    });

    it('should stay when a license is attached and the list of licenses is not loaded', () => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createSuccessfulRemoteDataObject$<any>({}));
      (clarinLicenseService.findAll as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$());
      (clarinLicenseService.findById as jasmine.Spy).and.returnValue(createSuccessfulRemoteDataObject$(new ClarinLicense()));
      init();

      component.selectedLicenseId = 5;
      component.updateLicense();
      fixture.detectChanges();

      expect(errorMessage()).not.toBeNull();
    });
  });

  describe('updateLicense', () => {
    beforeEach(() => {
      component.selectedLicenseId = 5;
    });

    it('should mark the cached item as stale after a successful update', () => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.callFake((requestId, callback) =>
        callback().pipe(map(() => createSuccessfulRemoteDataObject<any>({}))));

      component.updateLicense();

      expect(itemService.invalidateByHref).toHaveBeenCalledOnceWith('fake-item-selflink');
      expect(notificationsService.success).toHaveBeenCalledTimes(1);
    });

    it('should show an error and load the licenses again when the update fails', () => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createFailedRemoteDataObject$());

      component.updateLicense();

      expect(notificationsService.success).not.toHaveBeenCalled();
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(clarinLicenseService.findAll).toHaveBeenCalledTimes(2);
    });
  });

  describe('Update button', () => {
    const currentLicense = Object.assign(new ClarinLicense(), { id: 3, name: 'Current license' });
    const currentLicenseRD = createSuccessfulRemoteDataObject(createPaginatedList([currentLicense]));

    const initWithCurrentLicense = (response$: Observable<any>) => {
      (clarinLicenseService.searchBy as jasmine.Spy).and.returnValue(response$);
      fixture = TestBed.createComponent(ItemLicenseMapperComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    const expectUpdateDisabled = (disabled: boolean) => {
      const button = fixture.nativeElement.querySelector('button.btn-primary');
      expect(button.getAttribute('aria-disabled')).toBe(String(disabled));
    };

    const clickOn = (selector: string) => {
      fixture.nativeElement.querySelector(selector).click();
      fixture.detectChanges();
    };

    const expectSentLicenseId = (licenseId: number) => {
      expect(requestService.send).toHaveBeenCalledTimes(1);
      const url = (requestService.send as jasmine.Spy).calls.mostRecent().args[0].href;
      expect(url).toContain(`/core/items/fake-uuid/bundles?licenseID=${licenseId}`);
    };

    beforeEach(() => {
      spyOn(rdbService, 'buildFromRequestUUIDAndAwait').and.returnValue(createSuccessfulRemoteDataObject$<any>({}));
    });

    [
      { state: 'is loading', response$: NEVER },
      { state: 'cannot be loaded', response$: createFailedRemoteDataObject$() },
      { state: 'is not found', response$: of(createSuccessfulRemoteDataObject(createPaginatedList([]))) },
      { state: 'is loaded', response$: of(currentLicenseRD) },
    ].forEach(({ state, response$ }) => {
      it(`should not send anything without a change when the current license ${state}`, () => {
        initWithCurrentLicense(response$);

        expectUpdateDisabled(true);
        clickOn('button.btn-primary');
        component.updateLicense();

        expect(requestService.send).not.toHaveBeenCalled();
      });
    });

    it('should detach the license after it is removed', () => {
      initWithCurrentLicense(of(currentLicenseRD));

      clickOn('button.text-info');
      expectUpdateDisabled(false);
      clickOn('button.btn-primary');

      expectSentLicenseId(-1);
      expectUpdateDisabled(true);
    });

    it('should ignore the current license which is loaded after the remove click', () => {
      const response$ = new Subject<any>();
      initWithCurrentLicense(response$);

      clickOn('button.text-info');
      response$.next(currentLicenseRD);

      expect(component.currentLicense.value).toBeNull();
      clickOn('button.btn-primary');
      expectSentLicenseId(-1);
    });

    it('should attach the selected license', () => {
      initWithCurrentLicense(NEVER);
      component.selectedLicenseId = 5;
      fixture.detectChanges();

      clickOn('button.btn-primary');

      expectSentLicenseId(5);
      expectUpdateDisabled(true);
    });

    it('should show the attached license when the list of all licenses is not loaded yet', () => {
      const newLicense = Object.assign(new ClarinLicense(), { id: 5, name: 'New license' });
      (clarinLicenseService.findAll as jasmine.Spy).and.returnValue(NEVER);
      (clarinLicenseService.findById as jasmine.Spy).and.returnValue(createSuccessfulRemoteDataObject$(newLicense));
      initWithCurrentLicense(of(currentLicenseRD));
      // The page rendered on the server already offers the licenses
      component.selectedLicenseId = 5;
      fixture.detectChanges();

      clickOn('button.btn-primary');

      expect(clarinLicenseService.findById).toHaveBeenCalledWith('5');
      expect(fixture.nativeElement.querySelector('.alert-info a').textContent.trim()).toBe('New license');
    });

    it('should keep the license removed when it is removed while the attached one is loading', () => {
      const response$ = new Subject<any>();
      (clarinLicenseService.findById as jasmine.Spy).and.returnValue(response$);
      initWithCurrentLicense(of(currentLicenseRD));
      component.selectedLicenseId = 5;
      fixture.detectChanges();

      clickOn('button.btn-primary');
      clickOn('button.text-info');
      response$.next(createSuccessfulRemoteDataObject(Object.assign(new ClarinLicense(), { id: 5, name: 'New license' })));
      fixture.detectChanges();

      expect(component.currentLicense.value).toBeNull();
    });

    describe('when the server has not answered to an update', () => {
      const newLicense = Object.assign(new ClarinLicense(), { id: 5, name: 'New license' });
      let response$: Subject<any>;

      const expectChangeDisabled = async (disabled: boolean) => {
        fixture.detectChanges();
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('button.text-info').getAttribute('aria-disabled')).toBe(String(disabled));
        expect(fixture.nativeElement.querySelector('select').disabled).toBe(disabled);
      };

      beforeEach(() => {
        response$ = new Subject<any>();
        (rdbService.buildFromRequestUUIDAndAwait as jasmine.Spy).and.returnValue(response$);
        (clarinLicenseService.findById as jasmine.Spy).and.returnValue(createSuccessfulRemoteDataObject$(newLicense));
        initWithCurrentLicense(of(currentLicenseRD));
        component.selectedLicenseId = 5;
        fixture.detectChanges();
        clickOn('button.btn-primary');
      });

      it('should not take another change', async () => {
        await expectChangeDisabled(true);
        expectUpdateDisabled(true);

        clickOn('button.btn-primary');
        expectSentLicenseId(5);
        expect(component.currentLicense.value).toBe(currentLicense);
      });

      it('should take another change after the license is attached', async () => {
        response$.next(createSuccessfulRemoteDataObject({}));

        await expectChangeDisabled(false);
        expectUpdateDisabled(true);
        expect(component.currentLicense.value).toBe(newLicense);
      });

      it('should offer the same change again after the server refuses it', async () => {
        response$.next(createFailedRemoteDataObject());

        await expectChangeDisabled(false);
        expectUpdateDisabled(false);
        expect(component.selectedLicenseId).toBe(5);
        expect(component.currentLicense.value).toBe(currentLicense);
      });
    });

    [
      { state: 'is loaded', response: currentLicenseRD },
      { state: 'cannot be loaded', response: createFailedRemoteDataObject() },
    ].forEach(({ state, response }) => {
      it(`should keep the attached license when the one before it ${state} later`, () => {
        const newLicense = Object.assign(new ClarinLicense(), { id: 5, name: 'New license' });
        const response$ = new Subject<any>();
        (clarinLicenseService.findById as jasmine.Spy).and.returnValue(createSuccessfulRemoteDataObject$(newLicense));
        initWithCurrentLicense(response$);
        component.selectedLicenseId = 5;
        fixture.detectChanges();

        clickOn('button.btn-primary');
        response$.next(response);
        fixture.detectChanges();

        expect(component.currentLicense.value).toBe(newLicense);
        expect(fixture.nativeElement.querySelector('ds-error')).toBeNull();
      });
    });

    describe('when the first attached license is loaded after a later change', () => {
      const newLicense = Object.assign(new ClarinLicense(), { id: 6, name: 'New license' });
      let response$: Subject<any>;

      beforeEach(() => {
        response$ = new Subject<any>();
        (clarinLicenseService.findById as jasmine.Spy).and.returnValues(response$, createSuccessfulRemoteDataObject$(newLicense));
        initWithCurrentLicense(of(currentLicenseRD));
        component.selectedLicenseId = 5;
        fixture.detectChanges();
        clickOn('button.btn-primary');
      });

      [
        { state: 'is loaded', response: createSuccessfulRemoteDataObject(new ClarinLicense()) },
        { state: 'cannot be loaded', response: createFailedRemoteDataObject() },
      ].forEach(({ state, response }) => {
        it(`should keep the item without a license when it was removed and the old one ${state}`, () => {
          clickOn('button.text-info');
          clickOn('button.btn-primary');
          response$.next(response);
          fixture.detectChanges();

          expect(component.currentLicense.value).toBeNull();
          expect(fixture.nativeElement.querySelector('ds-error')).toBeNull();
        });

        it(`should keep the new license when another one was attached and the old one ${state}`, () => {
          component.selectedLicenseId = 6;
          fixture.detectChanges();
          clickOn('button.btn-primary');
          response$.next(response);
          fixture.detectChanges();

          expect(component.currentLicense.value).toBe(newLicense);
          expect(fixture.nativeElement.querySelector('ds-error')).toBeNull();
        });
      });
    });
  });
});
