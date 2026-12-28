import { HttpXsrfTokenExtractor } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  SimpleChange,
} from '@angular/core';
import {
  ComponentFixture,
  inject,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import {
  cold,
  getTestScheduler,
} from 'jasmine-marbles';
import {
  NEVER,
  of,
} from 'rxjs';
import { TestScheduler } from 'rxjs/testing';

import { AuthService } from '../../core/auth/auth.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { CookieService } from '../../core/services/cookie.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import { SubmissionJsonPatchOperationsService } from '../../core/submission/submission-json-patch-operations.service';
import { SubmissionRestService } from '../../core/submission/submission-rest.service';
import { SubmissionScopeType } from '../../core/submission/submission-scope-type';
import { LiveRegionService } from '../../shared/live-region/live-region.service';
import { getLiveRegionServiceStub } from '../../shared/live-region/live-region.service.stub';
import { ThemedLoadingComponent } from '../../shared/loading/themed-loading.component';
import { CookieServiceMock } from '../../shared/mocks/cookie.service.mock';
import { HttpXsrfTokenExtractorMock } from '../../shared/mocks/http-xsrf-token-extractor.mock';
import {
  mockSectionsData,
  mockSectionsList,
  mockSubmissionCollectionId,
  mockSubmissionDefinition,
  mockSubmissionId,
  mockSubmissionObjectNew,
  mockSubmissionSelfUrl,
  mockSubmissionState,
} from '../../shared/mocks/submission.mock';
import { getMockThemeService } from '../../shared/mocks/theme-service.mock';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import { AuthServiceStub } from '../../shared/testing/auth-service.stub';
import { ConfigurationDataServiceStub } from '../../shared/testing/configuration-data.service.stub';
import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { NotificationsServiceStub } from '../../shared/testing/notifications-service.stub';
import { SubmissionJsonPatchOperationsServiceStub } from '../../shared/testing/submission-json-patch-operations-service.stub';
import { SubmissionRestServiceStub } from '../../shared/testing/submission-rest-service.stub';
import { SubmissionServiceStub } from '../../shared/testing/submission-service.stub';
import { createTestComponent } from '../../shared/testing/utils.test';
import { ThemeService } from '../../shared/theme-support/theme.service';
import { UploaderComponent } from '../../shared/upload/uploader/uploader.component';
import { ThemedSubmissionSectionContainerComponent } from '../sections/container/themed-section-container.component';
import { SectionsService } from '../sections/sections.service';
import { VisibilityType } from '../sections/visibility-type';
import { SubmissionService } from '../submission.service';
import { SubmissionFormCollectionComponent } from './collection/submission-form-collection.component';
import { ThemedSubmissionFormFooterComponent } from './footer/themed-submission-form-footer.component';
import { SubmissionFormSectionAddComponent } from './section-add/submission-form-section-add.component';
import { SubmissionFormComponent } from './submission-form.component';
import { ThemedSubmissionUploadFilesComponent } from './submission-upload-files/themed-submission-upload-files.component';

describe('SubmissionFormComponent', () => {

  let comp: SubmissionFormComponent;
  let compAsAny: any;
  let fixture: ComponentFixture<SubmissionFormComponent>;
  let authServiceStub: AuthServiceStub;
  let scheduler: TestScheduler;

  const submissionServiceStub: SubmissionServiceStub = new SubmissionServiceStub();
  const submissionId = mockSubmissionId;
  const collectionId = mockSubmissionCollectionId;
  const submissionObjectNew: any = mockSubmissionObjectNew;
  const submissionDefinition: any = mockSubmissionDefinition;
  const submissionState: any = Object.assign({}, mockSubmissionState);
  const selfUrl: any = mockSubmissionSelfUrl;
  const sectionsList: any = mockSectionsList;
  const sectionsData: any = mockSectionsData;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [
        SubmissionFormComponent,
        TestComponent,
        TranslateModule.forRoot(),
      ],
      providers: [
        { provide: AuthService, useClass: AuthServiceStub },
        { provide: HALEndpointService, useValue: new HALEndpointServiceStub('workspaceitems') },
        { provide: SubmissionService, useValue: submissionServiceStub },
        { provide: SectionsService, useValue: { isSectionTypeAvailable: () => of(true) } },
        ChangeDetectorRef,
        SubmissionFormComponent,
      ],
    })
      .overrideComponent(SubmissionFormComponent, {
        remove: {
          imports: [
            ThemedLoadingComponent,
            ThemedSubmissionSectionContainerComponent,
            ThemedSubmissionFormFooterComponent,
            ThemedSubmissionUploadFilesComponent,
            SubmissionFormCollectionComponent,
            SubmissionFormSectionAddComponent,
          ] },
      })
      .compileComponents();
  }));

  describe('', () => {
    let testComp: TestComponent;
    let testFixture: ComponentFixture<TestComponent>;

    // synchronous beforeEach
    beforeEach(() => {
      submissionServiceStub.getSubmissionObject.and.returnValue(of(submissionState));
      const html = `
        <ds-submission-form [collectionId]="collectionId"
                                   [selfUrl]="selfUrl"
                                   [submissionDefinition]="submissionDefinition"
                                   [submissionId]="submissionId" [item]="item"></ds-submission-form>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });

    afterEach(() => {
      testFixture.destroy();
    });

    it('should create SubmissionFormComponent', inject([SubmissionFormComponent], (app: SubmissionFormComponent) => {
      expect(app).toBeDefined();
    }));
  });

  describe('', () => {
    beforeEach(() => {
      scheduler = getTestScheduler();
      fixture = TestBed.createComponent(SubmissionFormComponent);
      comp = fixture.componentInstance;
      compAsAny = comp;
      authServiceStub = TestBed.inject(AuthService as any);
      submissionServiceStub.startAutoSave.calls.reset();
      submissionServiceStub.resetSubmissionObject.calls.reset();
      submissionServiceStub.dispatchInit.calls.reset();
    });

    afterEach(() => {
      fixture.destroy();
      comp = null;
      compAsAny = null;
    });

    it('should not has effect when collectionId and submissionId are undefined', (done) => {

      scheduler.schedule(() => fixture.detectChanges());
      scheduler.flush();

      expect(compAsAny.isActive).toBeTruthy();
      expect(compAsAny.submissionSections).toBeUndefined();
      expect(compAsAny.subs).toEqual([]);
      expect(submissionServiceStub.startAutoSave).not.toHaveBeenCalled();
      expect(comp.isLoading$).toBeObservable(cold('(a|)', { a: true }));
      done();
    });

    it('should init properly when collectionId and submissionId are defined', (done) => {
      comp.collectionId = collectionId;
      comp.submissionId = submissionId;
      comp.submissionDefinition = submissionDefinition;
      comp.selfUrl = selfUrl;
      comp.sections = sectionsData;
      comp.submissionErrors = null;
      comp.item = new Item();

      submissionServiceStub.getSubmissionObject.and.returnValue(of(submissionState));
      submissionServiceStub.getSubmissionSections.and.returnValue(of(sectionsList));
      spyOn(authServiceStub, 'buildAuthHeader').and.returnValue('token');

      scheduler.schedule(() => {
        comp.ngOnChanges({
          collectionId: new SimpleChange(null, collectionId, true),
          submissionId: new SimpleChange(null, submissionId, true),
        });
        fixture.detectChanges();
      });
      scheduler.flush();

      expect(comp.submissionSections).toBeObservable(cold('(a|)', { a: sectionsList }));

      expect(submissionServiceStub.dispatchInit).toHaveBeenCalledWith(
        collectionId,
        submissionId,
        selfUrl,
        submissionDefinition,
        sectionsData,
        comp.item,
        null);
      expect(submissionServiceStub.startAutoSave).toHaveBeenCalled();
      done();
    });

    it('should return the visibility object of the collection section', () => {
      comp.submissionDefinition = submissionDefinition;
      fixture.detectChanges();
      const result = compAsAny.getCollectionVisibility();
      expect(result).toEqual({
        main: VisibilityType.HIDDEN,
        other: VisibilityType.HIDDEN,
      });
    });

    it('should return true if collection section visibility is hidden', () => {
      comp.submissionDefinition = submissionDefinition;
      fixture.detectChanges();
      expect(comp.isSectionHidden).toBe(true);
    });

    it('should return false for isSectionReadonly when collection section visibility is not READONLY', () => {
      const visibility = {
        main: VisibilityType.READONLY,
        other: VisibilityType.READONLY,
      };
      comp.submissionDefinition = Object.assign({}, submissionDefinition, { visibility: visibility });
      fixture.detectChanges();
      expect(comp.isSectionReadonly).toBe(false);
    });

    it('should update properly on collection change', (done) => {
      comp.collectionId = collectionId;
      comp.submissionId = submissionId;
      comp.submissionDefinition = submissionDefinition;
      comp.selfUrl = selfUrl;
      comp.sections = sectionsData;
      comp.item = new Item();

      scheduler.schedule(() => {
        comp.onCollectionChange(submissionObjectNew);
        fixture.detectChanges();
      });
      scheduler.flush();

      expect(comp.submissionDefinition).toEqual(submissionObjectNew.submissionDefinition);
      expect(comp.definitionId).toEqual(submissionObjectNew.submissionDefinition.name);
      expect(comp.sections).toEqual(submissionObjectNew.sections);

      expect(submissionServiceStub.resetSubmissionObject).toHaveBeenCalledWith(
        submissionObjectNew.collection.id,
        submissionId,
        selfUrl,
        submissionObjectNew.submissionDefinition,
        submissionObjectNew.sections,
        comp.item,
      );
      done();
    });

    it('should update only collection id on collection change when submission definition is not changed', (done) => {
      comp.collectionId = collectionId;
      comp.submissionId = submissionId;
      comp.definitionId = 'traditional';
      comp.submissionDefinition = submissionDefinition;
      comp.selfUrl = selfUrl;
      comp.sections = sectionsData;
      comp.item = new Item();

      scheduler.schedule(() => {
        comp.onCollectionChange({
          collection: {
            id: '45f2f3f1-ba1f-4f36-908a-3f1ea9a557eb',
          },
          submissionDefinition: {
            name: 'traditional',
          },
        } as any);
        fixture.detectChanges();
      });
      scheduler.flush();

      expect(submissionServiceStub.resetSubmissionObject).not.toHaveBeenCalled();
      done();
    });

  });
});

describe('SubmissionFormComponent with an upload', () => {
  let fixture: ComponentFixture<SubmissionFormComponent>;
  let requests: any[];

  beforeEach(async () => {
    requests = [];
    spyOn(window as any, 'XMLHttpRequest').and.callFake(function () {
      const request: any = {
        upload: {},
        open: () => null,
        send: () => null,
        setRequestHeader: () => null,
        getAllResponseHeaders: () => '',
        abort: () => request.onabort(),
      };
      requests.push(request);
      return request;
    });
    const submissionService = Object.assign(new SubmissionServiceStub(), {
      getSubmissionObject: () => of({ isLoading: false }),
      getSubmissionSections: () => of([]),
      getSubmissionObjectLinkName: () => 'workspaceitems',
      getSubmissionScope: () => SubmissionScopeType.WorkspaceItem,
      getSubmissionStatus: () => of(true),
      getSubmissionSaveProcessingStatus: () => of(false),
      getSubmissionDepositProcessingStatus: () => of(false),
      hasUnsavedModification: () => of(false),
    });
    const operationsService = new SubmissionJsonPatchOperationsServiceStub();
    operationsService.jsonPatchByResourceType.and.returnValue(of([]));

    TestBed.configureTestingModule({
      imports: [
        SubmissionFormComponent,
        TranslateModule.forRoot(),
      ],
      providers: [
        { provide: AuthService, useClass: AuthServiceStub },
        { provide: HALEndpointService, useValue: new HALEndpointServiceStub('workspaceitems') },
        { provide: SubmissionService, useValue: submissionService },
        { provide: SubmissionRestService, useClass: SubmissionRestServiceStub },
        { provide: SubmissionJsonPatchOperationsService, useValue: operationsService },
        { provide: SectionsService, useValue: { isSectionTypeAvailable: () => of(true) } },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: ThemeService, useValue: getMockThemeService() },
        { provide: HttpXsrfTokenExtractor, useValue: new HttpXsrfTokenExtractorMock('mock-token') },
        { provide: CookieService, useValue: new CookieServiceMock() },
        { provide: LiveRegionService, useValue: getLiveRegionServiceStub() },
        { provide: ConfigurationDataService, useClass: ConfigurationDataServiceStub },
      ],
    }).overrideComponent(SubmissionFormComponent, {
      remove: { imports: [ThemedLoadingComponent, SubmissionFormSectionAddComponent] },
    });
    await openForm(mockSubmissionId);
  });

  async function openForm(submissionId: string): Promise<void> {
    fixture = TestBed.createComponent(SubmissionFormComponent);
    Object.assign(fixture.componentInstance, {
      collectionId: mockSubmissionCollectionId,
      submissionId,
      submissionDefinition: mockSubmissionDefinition,
      selfUrl: mockSubmissionSelfUrl,
      item: new Item(),
    });
    fixture.componentInstance.ngOnChanges({
      collectionId: new SimpleChange(null, mockSubmissionCollectionId, true),
      submissionId: new SimpleChange(null, submissionId, true),
    });
    // The uploader and the footer are themed, so they are loaded lazily
    while (!fixture.debugElement.query(By.css('#deposit')) || !fixture.debugElement.query(By.directive(UploaderComponent))) {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
    }
    fixture.detectChanges();
  }

  function addFiles(...names: string[]): void {
    const uploader = fixture.debugElement.query(By.directive(UploaderComponent)).componentInstance.uploader;
    uploader.addToQueue(names.map((name) => new File(['data'], name)));
    fixture.detectChanges();
  }

  function answer(request: any, status: number, response: string): void {
    Object.assign(request, { status, response }).onload();
    fixture.detectChanges();
  }

  function depositDisabled(): string {
    return fixture.debugElement.query(By.css('#deposit')).nativeElement.getAttribute('aria-disabled');
  }

  it('should disable deposit until the last file is uploaded', () => {
    expect(depositDisabled()).withContext('before the upload').toBe('false');

    addFiles('first.txt', 'second.txt');
    expect(depositDisabled()).withContext('first file').toBe('true');

    answer(requests[0], 201, '{}');
    expect(depositDisabled()).withContext('second file').toBe('true');

    answer(requests[1], 201, '{}');
    expect(depositDisabled()).withContext('after the upload').toBe('false');
  });

  it('should enable deposit again when the upload fails', () => {
    addFiles('first.txt');
    expect(depositDisabled()).withContext('during the upload').toBe('true');

    answer(requests[0], 500, '{"status":500}');
    expect(depositDisabled()).withContext('after the failure').toBe('false');
  });

  it('should enable deposit again when all files are cancelled', () => {
    addFiles('first.txt', 'second.txt', 'third.txt');
    expect(depositDisabled()).withContext('during the upload').toBe('true');

    fixture.debugElement.query(By.css('ds-uploader .btn-danger')).nativeElement.click();
    fixture.detectChanges();

    expect(depositDisabled()).withContext('after the cancel').toBe('false');
    expect(requests.length).withContext('started uploads').toBe(1);
  });

  it('should keep deposit disabled in a form that is opened again during the upload', async () => {
    addFiles('first.txt', 'second.txt');
    fixture.destroy();

    await openForm('another submission');
    expect(depositDisabled()).withContext('another submission').toBe('false');
    fixture.destroy();

    await openForm(mockSubmissionId);
    expect(depositDisabled()).withContext('first file').toBe('true');

    addFiles('third.txt');
    answer(requests[0], 201, '{}');
    answer(requests[1], 201, '{}');
    expect(depositDisabled()).withContext('second file').toBe('true');

    answer(requests[2], 201, '{}');
    expect(depositDisabled()).withContext('after the upload').toBe('false');
  });

  it('should enable deposit again when the form is closed before its files are sent', async () => {
    fixture.destroy();
    spyOn(TestBed.inject(ConfigurationDataService), 'findByPropertyName').and.returnValue(NEVER);
    await openForm(mockSubmissionId);
    addFiles('first.txt');
    expect(depositDisabled()).withContext('waits for the size limit').toBe('true');
    fixture.destroy();

    await openForm(mockSubmissionId);
    expect(depositDisabled()).withContext('opened again').toBe('false');
  });

  it('should upload the next file after a failure with an answer that is not JSON', () => {
    addFiles('first.txt', 'second.txt');
    expect(depositDisabled()).withContext('during the upload').toBe('true');

    answer(requests[0], 502, '<html>Bad Gateway</html>');
    expect(requests.length).withContext('started uploads').toBe(2);

    answer(requests[1], 201, '{}');
    expect(depositDisabled()).withContext('after the upload').toBe('false');
  });
});

// declare a test component
@Component({
  selector: 'ds-test-cmp',
  template: ``,
})
class TestComponent {

  collectionId = mockSubmissionCollectionId;
  selfUrl = mockSubmissionSelfUrl;
  submissionDefinition = mockSubmissionDefinition;
  submissionId = mockSubmissionId;

}
