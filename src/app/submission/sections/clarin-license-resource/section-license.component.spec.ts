import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  NO_ERRORS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  fakeAsync,
  flush,
  inject,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import {
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { NgbCollapseConfig } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  concat,
  EMPTY,
  NEVER,
  of,
  Subject,
  throwError,
} from 'rxjs';
import { SubmissionFormsConfigDataService } from 'src/app/core/config/submission-forms-config-data.service';

import { RemoteDataBuildService } from '../../../core/cache/builders/remote-data-build.service';
import { ClarinLicenseDataService } from '../../../core/data/clarin/clarin-license-data.service';
import { CollectionDataService } from '../../../core/data/collection-data.service';
import { ConfigurationDataService } from '../../../core/data/configuration-data.service';
import { ItemDataService } from '../../../core/data/item-data.service';
import { buildPaginatedList } from '../../../core/data/paginated-list.model';
import { PatchRequest } from '../../../core/data/request.models';
import { RequestService } from '../../../core/data/request.service';
import { JsonPatchOperationPathCombiner } from '../../../core/json-patch/builder/json-patch-operation-path-combiner';
import { JsonPatchOperationsBuilder } from '../../../core/json-patch/builder/json-patch-operations-builder';
import { ClarinLicense } from '../../../core/shared/clarin/clarin-license.model';
import { Collection } from '../../../core/shared/collection.model';
import { License } from '../../../core/shared/license.model';
import { PageInfo } from '../../../core/shared/page-info.model';
import { FormBuilderService } from '../../../shared/form/builder/form-builder.service';
import { FormComponent } from '../../../shared/form/form.component';
import { FormService } from '../../../shared/form/form.service';
import { getMockFormOperationsService } from '../../../shared/mocks/form-operations-service.mock';
import { getMockFormService } from '../../../shared/mocks/form-service.mock';
import {
  mockSubmissionCollectionId,
  mockSubmissionId,
} from '../../../shared/mocks/submission.mock';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../shared/remote-data.utils';
import { NotificationsServiceStub } from '../../../shared/testing/notifications-service.stub';
import { SectionsServiceStub } from '../../../shared/testing/sections-service.stub';
import { SubmissionServiceStub } from '../../../shared/testing/submission-service.stub';
import {
  createPaginatedList,
  createTestComponent,
  dispatchSpaceKey,
} from '../../../shared/testing/utils.test';
import { SubmissionService } from '../../submission.service';
import { SectionFormOperationsService } from '../form/section-form-operations.service';
import { SectionDataObject } from '../models/section-data.model';
import { SectionsService } from '../sections.service';
import { SectionsType } from '../sections-type';
import { SubmissionSectionClarinLicenseComponent } from './section-license.component';

const collectionId = mockSubmissionCollectionId;
const submissionId = mockSubmissionId;
const licenseText = 'License text';
const helpDeskMail = 'help@desk.mail';
const mockCollection = Object.assign(new Collection(), {
  name: 'Community 1-Collection 1',
  id: collectionId,
  metadata: [
    {
      key: 'dc.title',
      language: 'en_US',
      value: 'Community 1-Collection 1',
    }],
  license: createSuccessfulRemoteDataObject$(Object.assign(new License(), { text: licenseText })),
});

function getMockSubmissionFormsConfigService(): SubmissionFormsConfigDataService {
  return jasmine.createSpyObj('FormOperationsService', {
    getConfigAll: jasmine.createSpy('getConfigAll'),
    getConfigByHref: jasmine.createSpy('getConfigByHref'),
    getConfigByName: jasmine.createSpy('getConfigByName'),
    getConfigBySearch: jasmine.createSpy('getConfigBySearch'),
  });
}

const sectionObject: SectionDataObject = {
  config: 'https://dspace7.4science.it/or2018/api/config/submissionforms/license',
  mandatory: true,
  data: {},
  errorsToShow: [],
  serverValidationErrors: [],
  header: 'submit.progressbar.describe.license',
  id: 'license',
  sectionType: SectionsType.License,
};

describe('SubmissionSectionClarinLicenseComponent', () => {

  const jsonPatchOpBuilder: any = jasmine.createSpyObj('operationsBuilder', {
    add: undefined,
    replace: undefined,
    remove: undefined,
  });

  const sectionsServiceStub = new SectionsServiceStub();

  const mockClarinDataService = jasmine.createSpyObj('ClarinDataService', {
    searchBy: jasmine.createSpy('searchBy'),
    findAll: jasmine.createSpy('findAll'),
  });

  const mockItemDataService = jasmine.createSpyObj('ItemDataService', {
    findByHref: jasmine.createSpy('findByHref'),
  });

  const mockRdbService = jasmine.createSpyObj('RemoteDataBuildService', {
    buildFromRequestUUID: jasmine.createSpy('buildFromRequestUUID'),
  });

  const configurationServiceSpy = jasmine.createSpyObj('configurationService', {
    findByPropertyName: of(helpDeskMail),
  });

  const mockRequestService = jasmine.createSpyObj('RequestService', {
    generateRequestId: jasmine.createSpy('generateRequestId'),
    send: jasmine.createSpy('send'),
  });

  const mockCollectionDataService = jasmine.createSpyObj('CollectionDataService', {
    findById: jasmine.createSpy('findById'),
    findByHref: jasmine.createSpy('findByHref'),
  });

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [
        CommonModule,
        FormsModule,
        NoopAnimationsModule,
        ReactiveFormsModule,
        TranslateModule.forRoot(),
        FormComponent,
        SubmissionSectionClarinLicenseComponent,
        TestComponent,
      ],
      providers: [
        { provide: SectionFormOperationsService, useValue: getMockFormOperationsService() },
        { provide: FormService, useValue: getMockFormService() },
        { provide: JsonPatchOperationsBuilder, useValue: jsonPatchOpBuilder },
        { provide: SubmissionFormsConfigDataService, useValue: getMockSubmissionFormsConfigService() },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: SectionsService, useValue: sectionsServiceStub },
        { provide: SubmissionService, useClass: SubmissionServiceStub },
        { provide: CollectionDataService, useValue: mockCollectionDataService },
        { provide: ClarinLicenseDataService, useValue: mockClarinDataService },
        { provide: ItemDataService, useValue: mockItemDataService },
        { provide: RemoteDataBuildService, useValue: mockRdbService },
        { provide: ConfigurationDataService, useValue: configurationServiceSpy },
        { provide: RequestService, useValue: mockRequestService },
        { provide: 'collectionIdProvider', useValue: collectionId },
        { provide: 'sectionDataProvider', useValue: Object.assign({}, sectionObject) },
        { provide: 'submissionIdProvider', useValue: submissionId },
        provideRouter([]),
        ChangeDetectorRef,
        FormBuilderService,
        SubmissionSectionClarinLicenseComponent,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents().then();
  }));

  describe('', () => {
    let testComp: TestComponent;
    let testFixture: ComponentFixture<TestComponent>;

    // synchronous beforeEach
    beforeEach(() => {
      mockCollectionDataService.findById.and.returnValue(createSuccessfulRemoteDataObject$(mockCollection));
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));
      sectionsServiceStub.getSectionErrors.and.returnValue(of([]));

      const html = `
        <ds-submission-section-license></ds-submission-section-license>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });

    afterEach(() => {
      testFixture.destroy();
    });

    it('should create ClarinSubmissionSectionLicenseComponent', inject([SubmissionSectionClarinLicenseComponent], (app: SubmissionSectionClarinLicenseComponent) => {
      expect(app).toBeDefined();
    }));

    describe('findClarinLicenseByName', () => {
      // the license name must be encoded exactly once in the byName query (RequestParam encodes it)
      const expectEncodedName = async (app: SubmissionSectionClarinLicenseComponent, name: string, encoded: string) => {
        mockClarinDataService.searchBy.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));
        await (app as any).findClarinLicenseByName(name);
        const options = mockClarinDataService.searchBy.calls.mostRecent().args[1];
        expect(options.searchParams.map((p) => `${p.fieldName}=${p.fieldValue}`)).toEqual([`name=${encoded}`]);
      };

      it('should encode an ampersand and spaces in the license name', inject([SubmissionSectionClarinLicenseComponent], async (app: SubmissionSectionClarinLicenseComponent) => {
        await expectEncodedName(app, 'Licence A & B', 'Licence%20A%20%26%20B');
      }));

      it('should encode a plus sign in the license name only once', inject([SubmissionSectionClarinLicenseComponent], async (app: SubmissionSectionClarinLicenseComponent) => {
        await expectEncodedName(app, 'GNU GPL 2.0+', 'GNU%20GPL%202.0%2B');
      }));
    });

    it('sendRequest should PATCH the submission object self link (route-aware, works for workflow items)',
      inject([SubmissionSectionClarinLicenseComponent], (app: SubmissionSectionClarinLicenseComponent) => {
        // Arrange: enable validation flow so sendRequest actually executes
        (app as any).couldShowValidationErrors = true;
        (app as any).sectionData = { id: 'clarin-license' } as any;
        (app as any).pathCombiner = new JsonPatchOperationPathCombiner('sections', 'clarin-license');

        const wsiId = 42;
        const selfHref = 'http://localhost/api/submission/workspaceitems/' + wsiId;

        // The component now resolves the current submission object and PATCHes its
        // self link directly, so stub getActualSubmissionItem with a succeeded
        // RemoteData exposing _links.self.href.
        spyOn(app as any, 'getActualSubmissionItem').and.returnValue(
          Promise.resolve({ hasSucceeded: true, payload: { _links: { self: { href: selfHref } } } }),
        );
        spyOn(app as any, 'updateSectionStatus').and.callFake(() => undefined);

        mockRequestService.generateRequestId.and.returnValue('req-id-1');
        mockRequestService.send.calls.reset();
        mockRdbService.buildFromRequestUUID.and.returnValue(of({ payload: { sections: {}, errors: [] } } as any));

        // Act
        return (app as any).sendRequest('My CLARIN License').then(() => {
          // Assert
          expect(mockRequestService.send).toHaveBeenCalledTimes(1);
          const sentRequest = mockRequestService.send.calls.mostRecent().args[0] as PatchRequest;
          expect(sentRequest.href).toBe(selfHref);
          const body: any[] = (sentRequest as any).body;
          expect(body.length).toBe(1);
          expect(body[0].op).toBe('replace');
          expect(body[0].path).toBe('/sections/clarin-license/select');
          expect(body[0].value).toBe('My CLARIN License');
        });
      }));
  });

  describe('license more details', () => {
    let fixture: ComponentFixture<SubmissionSectionClarinLicenseComponent>;
    let style: HTMLStyleElement;

    const details = (): HTMLElement =>
      fixture.nativeElement.querySelector('#aspect_submission_StepTransformer_list_accordion-body_lic_1');
    const toggle = (): HTMLElement => fixture.nativeElement.querySelector('.accordion-heading a');
    const isVisible = (el: HTMLElement): boolean => getComputedStyle(el).display !== 'none';

    beforeEach(() => {
      // Verbatim from node_modules/bootstrap/dist/css/bootstrap.css; the karma target lists the theme
      // with `inject: false`, so without it everything measures as visible.
      style = document.createElement('style');
      style.textContent = '.collapse:not(.show) { display: none; }';
      document.head.appendChild(style);

      TestBed.inject(NgbCollapseConfig).animation = false;

      mockClarinDataService.findAll = jasmine.createSpy('findAll')
        .and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));
      sectionsServiceStub.getSectionErrors.and.returnValue(of([]));
      // an unstubbed retrieveSubmission returns undefined, and the .pipe() on it rejects inside the
      // component's async ngOnInit, which wedges the whole karma run rather than failing a spec
      (TestBed.inject(SubmissionService) as any).retrieveSubmission.and.returnValue(
        createSuccessfulRemoteDataObject$({ _links: { self: { href: 'self' } } }),
      );

      fixture = TestBed.createComponent(SubmissionSectionClarinLicenseComponent);
      fixture.detectChanges();
    });

    afterEach(() => {
      style.remove();
      fixture.destroy();
    });

    // One spec, not two: a second TestBed.createComponent of this component in the same run never
    // settles (the browser disconnects after 30 s), so the whole open/close path is asserted here.
    it('keeps the details list hidden and opens it when the heading is clicked', () => {
      expect(toggle()).withContext('the more-details control did not render').not.toBeNull();
      expect(details()).withContext('the more-details list did not render').not.toBeNull();
      expect(isVisible(details()))
        .withContext('details list is visible before any click')
        .toBeFalse();
      expect(toggle().getAttribute('aria-expanded')).toEqual('false');

      toggle().click();
      fixture.detectChanges();

      expect(isVisible(details()))
        .withContext(`details list stayed hidden: display=${getComputedStyle(details()).display}`)
        .toBeTrue();
      expect(toggle().getAttribute('aria-expanded')).toEqual('true');
    });

    it('opens the details list from the keyboard', () => {
      expect(toggle().getAttribute('tabindex'))
        .withContext('the more-details control is not reachable with Tab')
        .toEqual('0');

      toggle().dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
      fixture.detectChanges();

      expect(isVisible(details()))
        .withContext('Enter on the more-details control did not open the list')
        .toBeTrue();
    });

    it('still renders as a control and not as plain text', () => {
      // Bootstrap's reboot greys out a:not([href]):not([class]) and leaves it no pointer cursor,
      // so the toggle has to keep one of the two.
      expect(toggle().matches('a:not([href]):not([class])'))
        .withContext(`the more-details control falls under Bootstrap's reboot: ${toggle().outerHTML.slice(0, 120)}`)
        .toBeFalse();
    });

    it('should prevent the page from scrolling when space is pressed', () => {
      expect(dispatchSpaceKey(toggle(), 'keydown').defaultPrevented).toBeTrue();
    });
  });

  describe('when the licenses cannot be loaded', () => {
    let fixture: ComponentFixture<SubmissionSectionClarinLicenseComponent>;

    const render = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const query = (selector: string): HTMLElement => fixture.nativeElement.querySelector(selector);

    beforeEach(async () => {
      mockClarinDataService.findAll = jasmine.createSpy('findAll').and.returnValue(concat(createFailedRemoteDataObject$(), NEVER));
      mockItemDataService.findByHref.and.returnValue(createSuccessfulRemoteDataObject$({
        metadata: { 'dc.rights': [{ value: 'Test Licence' }] },
      }));
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));
      sectionsServiceStub.getSectionErrors.and.returnValue(of([]));
      (TestBed.inject(SubmissionService) as any).retrieveSubmission.and.returnValue(
        createSuccessfulRemoteDataObject$({ _links: { self: { href: 'self' }, item: { href: 'item' } } }),
      );

      fixture = TestBed.createComponent(SubmissionSectionClarinLicenseComponent);
      await render();
    });

    afterEach(() => {
      fixture.destroy();
    });

    it('should show an error and still show the saved license', () => {
      expect(query('ds-error')).not.toBeNull();
      expect((query('#aspect_submission_StepTransformer_field_license') as HTMLInputElement).value).toBe('Test Licence');
      expect(sectionsServiceStub.getSectionErrors).toHaveBeenCalled();
    });

    it('should load the licenses again with the button', async () => {
      mockClarinDataService.findAll.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([
        Object.assign(new ClarinLicense(), { id: 7, name: 'Test Licence', clarinLicenseLabel: { label: 'PUB' } }),
      ])));
      query('ds-error + button').click();
      await render();

      expect(query('ds-error')).toBeNull();
      expect(query('#license_option_7')).not.toBeNull();
      expect((query('#aspect_submission_StepTransformer_field_license') as HTMLInputElement).value).toBe('Test Licence');
    });
  });

  describe('license selection', () => {
    let fixture: ComponentFixture<SubmissionSectionClarinLicenseComponent>;
    let style: HTMLStyleElement;

    const toggle = (): HTMLElement =>
      fixture.nativeElement.querySelector('#aspect_submission_StepTransformer_field_license');
    const menu = (): HTMLElement => fixture.nativeElement.querySelector('.dropdown-menu');
    const focused = (): HTMLElement => document.activeElement as HTMLElement;

    // Angular matches (keydown.ArrowDown) on event.key, ng-bootstrap then reads the legacy event.which.
    const press = (key: string, which: number): void => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      Object.defineProperty(event, 'which', { value: which });
      focused().dispatchEvent(event);
      fixture.detectChanges();
    };
    const isVisible = (el: HTMLElement): boolean => getComputedStyle(el).display !== 'none';

    beforeEach(async () => {
      // The .dropdown-menu display rules of node_modules/bootstrap/dist/css/bootstrap.css.
      style = document.createElement('style');
      style.textContent = '.dropdown-menu { display: none; } .dropdown-menu.show { display: block; }';
      document.head.appendChild(style);

      mockClarinDataService.findAll = jasmine.createSpy('findAll')
        .and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([
          Object.assign(new ClarinLicense(), { id: 7, name: 'Test Licence', clarinLicenseLabel: { label: 'PUB' } }),
        ])));
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));
      sectionsServiceStub.getSectionErrors.and.returnValue(of([]));
      (TestBed.inject(SubmissionService) as any).retrieveSubmission.and.returnValue(
        createSuccessfulRemoteDataObject$({ _links: { self: { href: 'self' } } }),
      );

      fixture = TestBed.createComponent(SubmissionSectionClarinLicenseComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    });

    afterEach(() => {
      style.remove();
      fixture.destroy();
    });

    it('opens the license menu when the toggle is clicked', () => {
      expect(isVisible(menu()))
        .withContext('the license menu is visible before any click')
        .toBeFalse();

      toggle().click();
      fixture.detectChanges();

      expect(isVisible(menu()))
        .withContext(`the license menu stayed hidden: display=${getComputedStyle(menu()).display}`)
        .toBeTrue();
      expect(menu().querySelector('#license_option_7'))
        .withContext('the license is not listed in the menu')
        .not.toBeNull();
    });

    it('links to the license list page', () => {
      const link: HTMLElement = fixture.nativeElement.querySelector('a.alert-link');

      expect(link.getAttribute('href')).toMatch(/\/licenses$/);
    });

    it('moves through the license options with the arrow keys', () => {
      toggle().focus();
      press('ArrowDown', 40);
      expect(isVisible(menu()))
        .withContext('ArrowDown on the toggle did not open the license menu')
        .toBeTrue();

      press('ArrowDown', 40);
      press('ArrowDown', 40);
      expect(focused().id)
        .withContext(`ArrowDown did not reach the license, focus is on ${focused().outerHTML.slice(0, 80)}`)
        .toEqual('license_option_7');

      press('ArrowUp', 38);
      expect((focused() as HTMLButtonElement).value)
        .withContext('ArrowUp did not go back to the "select a license" option')
        .toEqual('0');
    });

    const selectsWith = (key: string, which: number): void => {
      const selectLicense = spyOn(fixture.componentInstance, 'selectLicense');
      toggle().focus();
      press('ArrowDown', 40);
      press('ArrowDown', 40);
      press('ArrowDown', 40);

      press(key, which);
      // A synthetic key event does not make the browser press the focused button, so do what it does.
      expect(focused().tagName).toEqual('BUTTON');
      focused().click();
      fixture.detectChanges();

      expect(selectLicense).toHaveBeenCalledOnceWith(7);
      expect(isVisible(menu()))
        .withContext('the license menu stayed open after the choice')
        .toBeFalse();
    };

    it('selects the focused license with Enter', () => {
      selectsWith('Enter', 13);
    });

    it('selects the focused license with Space', () => {
      selectsWith(' ', 32);
    });

    it('returns focus to the license toggle after the choice', () => {
      selectsWith('Enter', 13);
      expect(focused())
        .withContext(`focus is on ${focused().outerHTML.slice(0, 80)}`)
        .toBe(toggle());
    });
  });

  describe('saving of the selected license', () => {
    let fixture: ComponentFixture<SubmissionSectionClarinLicenseComponent>;
    let notificationsService: NotificationsServiceStub;

    const licenses = [
      { id: 7, name: 'Saved License', clarinLicenseLabel: { label: 'PUB' } },
      { id: 8, name: 'Academic License', clarinLicenseLabel: { label: 'ACA' } },
      { id: 9, name: 'Restricted License', clarinLicenseLabel: { label: 'RES' } },
    ].map((license) => Object.assign(new ClarinLicense(), license));
    const savedSubmission = { sections: {}, errors: [] };

    const select = (licenseId: number): void => {
      void fixture.componentInstance.selectLicense(licenseId);
      flush();
      fixture.detectChanges();
    };
    const shownLicense = (): string => fixture.nativeElement.querySelector('#aspect_submission_StepTransformer_field_license').value;
    const isUnsupportedMessageShown = (): boolean => !fixture.nativeElement.querySelector('.alert-danger.in').hidden;
    const setLicenseOnServer = (name: string): void => (TestBed.inject(SubmissionService) as any).retrieveSubmission.and.returnValue(
      createSuccessfulRemoteDataObject$({ sections: { license: { name } }, _links: { self: { href: 'self' }, item: { href: 'item' } } }),
    );
    const sentLicenses = (): string[] => mockRequestService.send.calls.allArgs().map(([request]) => request.body[0].value);

    beforeEach(async () => {
      mockClarinDataService.findAll = jasmine.createSpy('findAll').and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList(licenses)));
      mockClarinDataService.searchBy.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([licenses[1]])));
      mockItemDataService.findByHref.and.returnValue(createSuccessfulRemoteDataObject$({
        metadata: { 'dc.rights': [{ value: 'Saved License' }] },
      }));
      mockRdbService.buildFromRequestUUID.and.returnValue(createSuccessfulRemoteDataObject$(savedSubmission));
      mockRequestService.send.calls.reset();
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));
      sectionsServiceStub.getSectionErrors.and.returnValue(of([]));
      sectionsServiceStub.getSectionData.and.returnValue(of({ name: 'Saved License' }));
      setLicenseOnServer('Saved License');
      notificationsService = TestBed.inject(NotificationsService) as any;

      fixture = TestBed.createComponent(SubmissionSectionClarinLicenseComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    });

    afterEach(() => {
      fixture.destroy();
    });

    it('should show the selected license when it is saved', fakeAsync(() => {
      select(8);

      expect(sentLicenses()).toEqual(['Academic License']);
      expect(shownLicense()).toBe('Academic License');
      expect(notificationsService.error).not.toHaveBeenCalled();
    }));

    it('should show an error and the saved license when the server refuses the selected one', fakeAsync(() => {
      mockRdbService.buildFromRequestUUID.and.returnValue(createFailedRemoteDataObject$('Refused', 422));
      select(8);

      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Saved License');
    }));

    it('should show an error and the saved license when the submission can not be loaded', fakeAsync(() => {
      (TestBed.inject(SubmissionService) as any).retrieveSubmission.and.returnValue(createFailedRemoteDataObject$('Server error', 500));
      select(8);

      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Saved License');
    }));

    it('should show an error and keep the saved license when the selected one can not be verified', fakeAsync(() => {
      mockClarinDataService.searchBy.and.returnValue(createFailedRemoteDataObject$('Server error', 500));
      select(8);

      expect(sentLicenses()).toEqual([]);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(isUnsupportedMessageShown()).toBeFalse();
      expect(shownLicense()).toBe('Saved License');
    }));

    it('should keep a license selected after the one that the server refuses', fakeAsync(() => {
      const refused$ = new Subject<any>();
      mockRdbService.buildFromRequestUUID.and.returnValues(refused$, createSuccessfulRemoteDataObject$(savedSubmission));
      select(8);
      select(9);
      refused$.next(createFailedRemoteDataObject('Refused', 422));
      flush();
      fixture.detectChanges();

      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Restricted License');
    }));

    it('should show an error and save nothing when there is no answer about the selected license', fakeAsync(() => {
      mockClarinDataService.searchBy.and.returnValue(EMPTY);
      select(8);

      expect(sentLicenses()).toEqual([]);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Saved License');
    }));

    it('should not save a license when the one selected before it is verified', fakeAsync(() => {
      const verified$ = new Subject<any>();
      mockClarinDataService.searchBy.and.returnValues(verified$, createSuccessfulRemoteDataObject$(createPaginatedList([])));
      select(8);
      select(9);
      verified$.next(createSuccessfulRemoteDataObject(createPaginatedList([licenses[1]])));
      flush();
      fixture.detectChanges();

      expect(sentLicenses()).toEqual(['']);
      expect(isUnsupportedMessageShown()).toBeTrue();
    }));

    it('should save a license when the server does not answer about the one selected before it', fakeAsync(() => {
      const verified$ = new Subject<any>();
      mockClarinDataService.searchBy.and.returnValues(verified$, createSuccessfulRemoteDataObject$(createPaginatedList([licenses[2]])));
      select(8);
      select(9);
      expect(sentLicenses()).toEqual(['Restricted License']);

      verified$.next(createFailedRemoteDataObject('Gateway timeout', 504));
      flush();
      fixture.detectChanges();
      expect(sentLicenses()).toEqual(['Restricted License']);
      expect(notificationsService.error).not.toHaveBeenCalled();
      expect(shownLicense()).toBe('Restricted License');
    }));

    it('should show the selected license when the server saved it but its answer is lost', fakeAsync(() => {
      mockRdbService.buildFromRequestUUID.and.returnValue(createFailedRemoteDataObject$('Gateway timeout', 504));
      setLicenseOnServer('Academic License');
      select(8);

      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Academic License');
    }));

    it('should save the next license after the previous one and return to it when the next one is refused', fakeAsync(() => {
      const saved$ = new Subject<any>();
      mockRdbService.buildFromRequestUUID.and.returnValues(saved$, createFailedRemoteDataObject$('Refused', 422));
      select(8);
      select(9);
      expect(sentLicenses()).toEqual(['Academic License']);

      setLicenseOnServer('Academic License');
      saved$.next(createSuccessfulRemoteDataObject(savedSubmission));
      flush();
      fixture.detectChanges();

      expect(sentLicenses()).toEqual(['Academic License', 'Restricted License']);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Academic License');
    }));

    it('should save the refused license again when the user selects it once more in the meantime', fakeAsync(() => {
      const refused$ = new Subject<any>();
      mockRdbService.buildFromRequestUUID.and.returnValues(refused$, createSuccessfulRemoteDataObject$(savedSubmission));
      select(8);
      select(9);
      select(8);
      refused$.next(createFailedRemoteDataObject('Refused', 422));
      flush();
      fixture.detectChanges();

      expect(sentLicenses()).toEqual(['Academic License', 'Academic License']);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Academic License');
    }));

    it('should keep a license selected before the saved one is loaded', fakeAsync(() => {
      const item$ = new Subject<any>();
      mockItemDataService.findByHref.and.returnValue(item$);
      fixture.destroy();
      fixture = TestBed.createComponent(SubmissionSectionClarinLicenseComponent);
      fixture.detectChanges();
      flush();
      select(8);
      item$.next(createSuccessfulRemoteDataObject({ metadata: { 'dc.rights': [{ value: 'Saved License' }] } }));
      flush();
      fixture.detectChanges();

      expect(sentLicenses()).toEqual(['Academic License']);
      expect(shownLicense()).toBe('Academic License');
    }));

    it('should show the saved license and save the next one when the server did not answer at all', fakeAsync(() => {
      (TestBed.inject(SubmissionService) as any).retrieveSubmission.and.returnValue(throwError(() => new Error()));
      select(8);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Saved License');

      setLicenseOnServer('Saved License');
      select(9);
      expect(sentLicenses()).toEqual(['Restricted License']);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownLicense()).toBe('Restricted License');
    }));

    it('should save no license without a message when the default option is selected', fakeAsync(() => {
      mockClarinDataService.searchBy.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));
      select(0);

      expect(sentLicenses()).toEqual(['']);
      expect(isUnsupportedMessageShown()).toBeFalse();
      expect(notificationsService.error).not.toHaveBeenCalled();
    }));

    it('should show a message and save no license when the selected one is not supported', fakeAsync(() => {
      mockClarinDataService.searchBy.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));
      select(8);

      expect(sentLicenses()).toEqual(['']);
      expect(isUnsupportedMessageShown()).toBeTrue();
    }));

    it('should load the licenses when some of them have no main label', async () => {
      const withoutLabel = [10, 11].map((id) => Object.assign(new ClarinLicense(), { id, name: `License ${id}`, clarinLicenseLabel: null }));
      mockClarinDataService.findAll.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([...withoutLabel, ...licenses])));

      await expectAsync(fixture.componentInstance.loadLicenses4Selector()).toBeResolved();

      expect(fixture.componentInstance.licenses4Selector.map(({ id }) => id)).toEqual([7, 10, 11, 8, 9]);
    });
  });

  describe('license selector button', () => {
    const triggerId = 'license-text';

    afterEach(() => {
      document.getElementById(triggerId)?.remove();
    });

    it('opens the license selector by clicking the trigger the license-selector script appends to the body',
      inject([SubmissionSectionClarinLicenseComponent], (app: SubmissionSectionClarinLicenseComponent) => {
        const trigger = document.createElement('a');
        trigger.id = triggerId;
        document.body.appendChild(trigger);
        const triggerClick = spyOn(trigger, 'click');

        app.clickLicense();

        expect(triggerClick).toHaveBeenCalledTimes(1);
      }));

    it('does not throw when the license selector trigger is not in the DOM',
      inject([SubmissionSectionClarinLicenseComponent], (app: SubmissionSectionClarinLicenseComponent) => {
        document.getElementById(triggerId)?.remove();

        expect(() => app.clickLicense()).not.toThrow();
      }));

    it('calls clickLicense from the license selector button in the template', () => {
      mockClarinDataService.findAll.and.returnValue(
        createSuccessfulRemoteDataObject$(buildPaginatedList(new PageInfo(), [])));
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));
      sectionsServiceStub.getSectionErrors.and.returnValue(of([]));

      const fixture = TestBed.createComponent(SubmissionSectionClarinLicenseComponent);
      fixture.detectChanges();
      const clickLicense = spyOn(fixture.componentInstance, 'clickLicense');

      fixture.debugElement.query(By.css('#button-holder')).nativeElement.click();

      expect(clickLicense).toHaveBeenCalledTimes(1);
    });
  });
});

// declare a test component
@Component({
  selector: 'ds-test-cmp',
  template: ``,
  imports: [
    FormsModule,
    ReactiveFormsModule,
  ],
})
class TestComponent {

}
