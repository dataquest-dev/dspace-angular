import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  NO_ERRORS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  inject,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import {
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormGroup,
} from '@angular/forms';
import {
  DynamicFormControlEvent,
  DynamicFormControlEventType,
} from '@ng-dynamic-forms/core';
import { Store } from '@ngrx/store';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import { cold } from 'jasmine-marbles';
import {
  BehaviorSubject,
  of,
} from 'rxjs';

import { ObjectCacheService } from '../../../core/cache/object-cache.service';
import { FormRowModel } from '../../../core/config/models/config-submission-form.model';
import { SubmissionFormsConfigDataService } from '../../../core/config/submission-forms-config-data.service';
import { ConfigurationDataService } from '../../../core/data/configuration-data.service';
import { RequestService } from '../../../core/data/request.service';
import { JsonPatchOperationPathCombiner } from '../../../core/json-patch/builder/json-patch-operation-path-combiner';
import { JsonPatchOperationType } from '../../../core/json-patch/json-patch.model';
import {
  jsonPatchOperationsReducer,
  JsonPatchOperationsState,
} from '../../../core/json-patch/json-patch-operations.reducer';
import { WorkflowItem } from '../../../core/submission/models/workflowitem.model';
import { WorkspaceItem } from '../../../core/submission/models/workspaceitem.model';
import { SubmissionObjectDataService } from '../../../core/submission/submission-object-data.service';
import { AUTHOR_METADATA_FIELD_NAME } from '../../../shared/form/builder/ds-dynamic-form-ui/models/clarin-name.model';
import { DynamicConcatModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-concat.model';
import { DsDynamicInputModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-input.model';
import { DynamicRowArrayModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-row-array-model';
import { DynamicRowGroupModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-row-group-model';
import { FormBuilderService } from '../../../shared/form/builder/form-builder.service';
import { FormFieldModel } from '../../../shared/form/builder/models/form-field.model';
import { FormFieldMetadataValueObject } from '../../../shared/form/builder/models/form-field-metadata-value.model';
import { FormComponent } from '../../../shared/form/form.component';
import { FormService } from '../../../shared/form/form.service';
import { getMockFormBuilderService } from '../../../shared/mocks/form-builder-service.mock';
import { getMockFormOperationsService } from '../../../shared/mocks/form-operations-service.mock';
import { getMockFormService } from '../../../shared/mocks/form-service.mock';
import {
  mockSubmissionCollectionId,
  mockSubmissionId,
  mockUploadResponse1ParsedErrors,
} from '../../../shared/mocks/submission.mock';
import { getMockThemeService } from '../../../shared/mocks/theme-service.mock';
import { getMockTranslateService } from '../../../shared/mocks/translate.service.mock';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import { createSuccessfulRemoteDataObject$ } from '../../../shared/remote-data.utils';
import { NotificationsServiceStub } from '../../../shared/testing/notifications-service.stub';
import { SectionsServiceStub } from '../../../shared/testing/sections-service.stub';
import { SubmissionServiceStub } from '../../../shared/testing/submission-service.stub';
import { createTestComponent } from '../../../shared/testing/utils.test';
import { ThemeService } from '../../../shared/theme-support/theme.service';
import { SubmissionSectionError } from '../../objects/submission-section-error.model';
import { SubmissionService } from '../../submission.service';
import { SectionDataObject } from '../models/section-data.model';
import { SectionsService } from '../sections.service';
import { SectionsType } from '../sections-type';
import { SubmissionSectionFormComponent } from './section-form.component';
import { SectionFormOperationsService } from './section-form-operations.service';

function getMockSubmissionFormsConfigService(): SubmissionFormsConfigDataService {
  return jasmine.createSpyObj('FormOperationsService', {
    getConfigAll: jasmine.createSpy('getConfigAll'),
    getConfigByHref: jasmine.createSpy('getConfigByHref'),
    getConfigByName: jasmine.createSpy('getConfigByName'),
    getConfigBySearch: jasmine.createSpy('getConfigBySearch'),
    findByHref: jasmine.createSpy('findByHref'),
  });
}

const sectionObject: SectionDataObject = {
  config: 'https://dspace7.4science.it/or2018/api/config/submissionforms/traditionalpageone',
  mandatory: true,
  data: {},
  errorsToShow: [],
  serverValidationErrors: [],
  header: 'submit.progressbar.describe.stepone',
  id: 'traditionalpageone',
  sectionType: SectionsType.SubmissionForm,
};

const testFormConfiguration = {
  name: 'testFormConfiguration',
  rows: [
    {
      fields: [
        {
          input: {
            type: 'onebox',
          },
          label: 'Title',
          mandatory: 'true',
          repeatable: false,
          hints: ' Enter Title.',
          selectableMetadata: [
            {
              metadata: 'dc.title',
            },
          ],
          languageCodes: [],
        } as FormFieldModel,
      ],
    } as FormRowModel,
    {
      fields: [
        {
          input: {
            type: 'onebox',
          },
          label: 'Author',
          mandatory: 'false',
          repeatable: false,
          hints: ' Enter Author.',
          selectableMetadata: [
            {
              metadata: 'dc.contributor',
            },
          ],
          languageCodes: [],
        } as FormFieldModel,
      ],
    } as FormRowModel,
  ],
  type: 'submissionform',
  _links: {
    self: {
      href: 'testFormConfiguration.url',
    },
  },
} as any;

const testFormModel = [
  new DynamicRowGroupModel({
    id: 'df-row-group-config-1',
    group: [new DsDynamicInputModel({ id: 'dc.title', metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false })],
  }),
  new DynamicRowGroupModel({
    id: 'df-row-group-config-2',
    group: [new DsDynamicInputModel({ id: 'dc.contributor', metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false })],
  }),
];

const dynamicFormControlEvent: DynamicFormControlEvent = {
  $event: new Event('change'),
  context: null,
  control: null,
  group: testFormModel[0] as any,
  model: testFormModel[0].group[0],
  type: DynamicFormControlEventType.Change,
};

describe('SubmissionSectionFormComponent test suite', () => {

  let comp: SubmissionSectionFormComponent;
  let compAsAny: any;
  let fixture: ComponentFixture<SubmissionSectionFormComponent>;
  let submissionServiceStub: SubmissionServiceStub;
  let notificationsServiceStub: NotificationsServiceStub;
  let formService: any = getMockFormService();
  let themeService = getMockThemeService();

  let formOperationsService: any;
  let formBuilderService: any;
  let translateService: any;

  const sectionsServiceStub: any = new SectionsServiceStub();
  const formConfigService: any = getMockSubmissionFormsConfigService();
  const submissionId = mockSubmissionId;
  const collectionId = mockSubmissionCollectionId;
  const parsedSectionErrors: any = mockUploadResponse1ParsedErrors.traditionalpageone;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        TranslateModule.forRoot(),
        FormComponent,
        SubmissionSectionFormComponent,
        TestComponent,
      ],
      providers: [
        { provide: FormBuilderService, useValue: getMockFormBuilderService() },
        { provide: SectionFormOperationsService, useValue: getMockFormOperationsService() },
        { provide: FormService, useValue: formService },
        { provide: SubmissionFormsConfigDataService, useValue: formConfigService },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: SectionsService, useValue: sectionsServiceStub },
        { provide: ThemeService, useValue: themeService },
        { provide: SubmissionService, useClass: SubmissionServiceStub },
        { provide: TranslateService, useValue: getMockTranslateService() },
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        { provide: ObjectCacheService, useValue: { remove: () => { }, hasBySelfLinkObservable: () => of(false), hasByHref$: () => of(false) } },
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        { provide: RequestService, useValue: { removeByHrefSubstring: () => { }, hasByHref$: () => of(false) } },
        { provide: 'collectionIdProvider', useValue: collectionId },
        { provide: 'sectionDataProvider', useValue: Object.assign({}, sectionObject) },
        { provide: 'submissionIdProvider', useValue: submissionId },
        { provide: SubmissionObjectDataService, useValue: { getHrefByID: () => of('testUrl'), findById: () => createSuccessfulRemoteDataObject$(new WorkspaceItem()) } },
        ChangeDetectorRef,
        SubmissionSectionFormComponent,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents().then();
  }));

  describe('', () => {
    let testComp: TestComponent;
    let testFixture: ComponentFixture<TestComponent>;

    // synchronous beforeEach
    beforeEach(() => {
      const sectionData = {};
      formService.isValid.and.returnValue(of(true));
      formConfigService.findByHref.and.returnValue(of(testFormConfiguration));
      sectionsServiceStub.getSectionData.and.returnValue(of(sectionData));
      sectionsServiceStub.getSectionServerErrors.and.returnValue(of([]));

      const html = `
        <ds-submission-section-form></ds-submission-section-form>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });

    afterEach(() => {
      testFixture.destroy();
    });

    it('should create SubmissionSectionFormComponent', inject([SubmissionSectionFormComponent], (app: SubmissionSectionFormComponent) => {

      expect(app).toBeDefined();

    }));
  });

  describe('', () => {
    beforeEach(() => {
      fixture = TestBed.createComponent(SubmissionSectionFormComponent);
      comp = fixture.componentInstance;
      compAsAny = comp;
      submissionServiceStub = TestBed.inject(SubmissionService as any);
      formService = TestBed.inject(FormService);
      formBuilderService = TestBed.inject(FormBuilderService);
      formOperationsService = TestBed.inject(SectionFormOperationsService);
      translateService = TestBed.inject(TranslateService);
      notificationsServiceStub = TestBed.inject(NotificationsService as any);

      translateService.get.and.returnValue(of('test'));
      compAsAny.pathCombiner = new JsonPatchOperationPathCombiner('sections', sectionObject.id);
    });

    afterEach(() => {
      fixture.destroy();
      comp = null;
      compAsAny = null;
    });

    it('should init section properly', () => {
      const sectionData = {};
      formService.isValid.and.returnValue(of(true));
      formConfigService.findByHref.and.returnValue(createSuccessfulRemoteDataObject$(testFormConfiguration));
      sectionsServiceStub.getSectionData.and.returnValue(of(sectionData));
      sectionsServiceStub.getSectionServerErrors.and.returnValue(of([]));
      sectionsServiceStub.isSectionReadOnly.and.returnValue(of(false));

      spyOn(comp, 'initForm');
      spyOn(comp, 'subscriptions');

      comp.onSectionInit();
      fixture.detectChanges();

      expect(compAsAny.formConfig).toEqual(testFormConfiguration);
      expect(comp.sectionData.errorsToShow).toEqual([]);
      expect(comp.sectionData.data).toEqual(sectionData);
      expect(comp.isLoading).toBeFalsy();
      expect(comp.initForm).toHaveBeenCalledWith(sectionData, [], []);
      expect(comp.subscriptions).toHaveBeenCalled();
    });

    it('should init form model properly', () => {
      formBuilderService.modelFromConfiguration.and.returnValue(testFormModel);
      const sectionData = {};

      comp.initForm(sectionData, [], []);

      expect(comp.formModel).toEqual(testFormModel);

    });

    it('should show unsaved values in the form, but keep the saved ones in the section data', () => {
      const contributor = [new FormFieldMetadataValueObject('Smith')];
      const newTitle = [new FormFieldMetadataValueObject('new')];
      const saved = {
        'dc.title': [new FormFieldMetadataValueObject('old')],
        'dc.description': [new FormFieldMetadataValueObject('deleted')],
        'dc.contributor': contributor,
      };
      compAsAny.formData = { 'dc.title': newTitle };
      formBuilderService.modelFromConfiguration.and.returnValue(testFormModel);
      sectionsServiceStub.updateSectionData.calls.reset();

      comp.initForm(saved, [], [], ['dc.title', 'dc.description']);

      expect(formBuilderService.modelFromConfiguration.calls.mostRecent().args[3]).toEqual({ 'dc.title': newTitle, 'dc.contributor': contributor });
      expect(sectionsServiceStub.updateSectionData.calls.mostRecent().args[2]).toBe(saved);
    });

    it('should set a section Error when init form model fails', () => {
      formBuilderService.modelFromConfiguration.and.throwError('test');
      translateService.instant.and.returnValue('test');
      const sectionData = {};
      const sectionError: SubmissionSectionError = {
        message: 'test' + 'Error: test',
        path: '/sections/' + sectionObject.id,
      };

      comp.initForm(sectionData, [], []);

      expect(comp.formModel).toBeUndefined();
      expect(sectionsServiceStub.setSectionError).toHaveBeenCalledWith(submissionId, sectionObject.id, sectionError);

    });

    it('should return true when has Metadata Enrichment', () => {
      const newSectionData = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      compAsAny.formData = {};
      compAsAny.sectionMetadata = ['dc.title'];
      compAsAny.sectionData.data = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      spyOn(compAsAny, 'inCurrentSubmissionScope').and.callThrough();

      expect(comp.hasMetadataEnrichment(newSectionData)).toBeTruthy();
      expect(compAsAny.inCurrentSubmissionScope).toHaveBeenCalledWith('dc.title');
    });

    it('should return false when has not Metadata Enrichment', () => {
      const newSectionData = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      compAsAny.formData = newSectionData;
      compAsAny.sectionMetadata = ['dc.title'];
      compAsAny.sectionData.data = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      spyOn(compAsAny, 'inCurrentSubmissionScope').and.callThrough();

      expect(comp.hasMetadataEnrichment(newSectionData)).toBeFalsy();
      expect(compAsAny.inCurrentSubmissionScope).toHaveBeenCalledWith('dc.title');
    });

    it('should return false when metadata has Metadata Enrichment but not belonging to sectionMetadata', () => {
      const newSectionData = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      compAsAny.formData = newSectionData;
      compAsAny.sectionMetadata = [];
      expect(comp.hasMetadataEnrichment(newSectionData)).toBeFalsy();
    });

    it('should not rebuild the form because of metadata the form does not have', () => {
      spyOn(comp, 'initForm');
      const title = [new FormFieldMetadataValueObject('test')];
      comp.sectionData.data = { 'dc.title': title };
      comp.sectionData.errorsToShow = [];
      compAsAny.formConfig = testFormConfiguration;
      compAsAny.formData = { 'dc.title': title };
      compAsAny.sectionMetadata = ['dc.title', 'dc.contributor'];

      comp.updateForm({
        data: { 'dc.title': title, 'local.files.count': [new FormFieldMetadataValueObject('1')] }, errorsToShow: [],
      } as any);

      expect(comp.initForm).not.toHaveBeenCalled();
    });

    it('should rebuild a form with a relationship field because of metadata the form does not have', () => {
      compAsAny.formConfig = { rows: [{ fields: [{ selectableRelationship: { relationshipType: 'isAuthorOfPublication' } }] }] };
      compAsAny.formData = {};
      compAsAny.sectionMetadata = [];

      expect(comp.hasMetadataEnrichment({ 'dspace.entity.type': [new FormFieldMetadataValueObject('Publication')] })).toBeTrue();
    });

    it('should rebuild a form with a group of fields because of metadata the form does not have', () => {
      compAsAny.formConfig = { rows: [{ fields: [{ rows: [{ fields: [] }] }] }] };
      compAsAny.formData = {};
      compAsAny.sectionMetadata = ['dc.contributor.author'];

      expect(comp.hasMetadataEnrichment({ 'dc.contributor.affiliation': [new FormFieldMetadataValueObject('UFAL')] })).toBeTrue();
    });

    it('should rebuild the form when the server removed one of two values with the same text', () => {
      spyOn(comp, 'initForm');
      const smith = new FormFieldMetadataValueObject('Smith');
      comp.sectionData.data = { 'dc.contributor': [smith, smith] };
      comp.sectionData.errorsToShow = [];
      compAsAny.formConfig = testFormConfiguration;
      compAsAny.formData = { 'dc.contributor': [smith, smith] };
      compAsAny.sectionMetadata = ['dc.contributor'];

      comp.updateForm({ data: { 'dc.contributor': [smith] }, errorsToShow: [] } as any);

      expect(comp.initForm).toHaveBeenCalled();
    });

    it('should rebuild the form when the server removed a value that the form still shows', () => {
      spyOn(comp, 'initForm');
      const title = [new FormFieldMetadataValueObject('test')];
      const contributor = [new FormFieldMetadataValueObject('Smith')];
      comp.sectionData.data = { 'dc.title': title, 'dc.contributor': contributor };
      comp.sectionData.errorsToShow = [];
      compAsAny.formConfig = testFormConfiguration;
      compAsAny.formData = { 'dc.title': title, 'dc.contributor': contributor };
      compAsAny.sectionMetadata = ['dc.title', 'dc.contributor'];

      comp.updateForm({ data: { 'dc.title': title }, errorsToShow: [] } as any);

      expect(comp.initForm).toHaveBeenCalled();
    });

    it('should not rebuild the form because of a value that was not saved yet', () => {
      spyOn(comp, 'initForm');
      const title = [new FormFieldMetadataValueObject('test')];
      comp.sectionData.data = {};
      comp.sectionData.errorsToShow = [];
      compAsAny.formConfig = testFormConfiguration;
      compAsAny.formData = { 'dc.title': title, 'dc.contributor': [new FormFieldMetadataValueObject('Smith')] };
      compAsAny.sectionMetadata = ['dc.title', 'dc.contributor'];

      comp.updateForm({ data: { 'dc.title': title }, errorsToShow: [] } as any);

      expect(comp.initForm).not.toHaveBeenCalled();
    });

    describe('when the user has changed the title while the form was being saved', () => {
      const oldTitle = [new FormFieldMetadataValueObject('old')];
      const newTitle = [new FormFieldMetadataValueObject('new')];
      const contributor = [new FormFieldMetadataValueObject('Smith')];

      beforeEach(() => {
        spyOn(comp, 'initForm');
        comp.sectionData.data = {};
        comp.sectionData.errorsToShow = [];
        compAsAny.formConfig = testFormConfiguration;
        compAsAny.sectionMetadata = ['dc.title', 'dc.contributor'];
        submissionServiceStub.getUnsavedFields.and.returnValue(of(['dc.title']));
      });

      it('should not rebuild the form because the server has the old title', () => {
        compAsAny.formData = { 'dc.title': newTitle, 'dc.contributor': contributor };

        comp.updateForm({ data: { 'dc.title': oldTitle, 'dc.contributor': contributor }, errorsToShow: [] } as any);

        expect(comp.initForm).not.toHaveBeenCalled();
      });

      it('should keep the new title when the form is rebuilt because of another field', () => {
        const data = { 'dc.title': oldTitle, 'dc.contributor': contributor };
        compAsAny.formData = { 'dc.title': newTitle };

        comp.updateForm({ data, errorsToShow: [] } as any);

        expect(comp.initForm).toHaveBeenCalledWith(data, [], undefined, ['dc.title']);
      });
    });

    describe('inCurrentSubmissionScope', () => {
      beforeEach(() => {
        // @ts-ignore
        comp.formConfig = {
          rows: [
            {
              fields: [
                {
                  selectableMetadata: [{ metadata: 'scoped.workflow' }],
                  scope: 'WORKFLOW',
                } as FormFieldModel,
              ],
            },
            {
              fields: [
                {
                  selectableMetadata: [{ metadata: 'scoped.workspace' }],
                  scope: 'WORKSPACE',
                } as FormFieldModel,
              ],
            },
            {
              fields: [
                {
                  selectableMetadata: [{ metadata: 'scoped.workflow.relation' }],
                  scope: 'WORKFLOW',
                } as FormFieldModel,
              ],
            },
            {
              fields: [
                {
                  selectableMetadata: [{ metadata: 'scoped.workspace.relation' }],
                  scope: 'WORKSPACE',
                } as FormFieldModel,
              ],
            },
            {
              fields: [
                {
                  selectableMetadata: [{ metadata: 'dc.title' }],
                } as FormFieldModel,
              ],
            },
          ],
        };
      });

      describe('in workspace scope', () => {
        beforeEach(() => {
          // @ts-ignore
          comp.submissionObject = { type: WorkspaceItem.type.value };
        });

        it('should return true for unscoped fields', () => {
          expect((comp as any).inCurrentSubmissionScope('dc.title')).toBe(true);
        });

        it('should return true for fields scoped to workspace', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workspace')).toBe(true);
        });

        it('should return false for fields scoped to workflow', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workflow')).toBe(false);
        });

        it('should return true for relation fields scoped to workspace', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workspace.relation')).toBe(true);
        });

        it('should return false for relation fields scoped to workflow', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workflow.relation')).toBe(false);
        });
      });

      describe('in workflow scope', () => {
        beforeEach(() => {
          // @ts-ignore
          comp.submissionObject = { type: WorkflowItem.type.value };
        });

        it('should return true when field is unscoped', () => {
          expect((comp as any).inCurrentSubmissionScope('dc.title')).toBe(true);
        });

        it('should return true for fields scoped to workflow', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workflow')).toBe(true);
        });

        it('should return false for fields scoped to workspace', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workspace')).toBe(false);
        });

        it('should return true for relation fields scoped to workflow', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workflow.relation')).toBe(true);
        });

        it('should return false for relation fields scoped to workspace', () => {
          expect((comp as any).inCurrentSubmissionScope('scoped.workspace.relation')).toBe(false);
        });
      });
    });

    it('should update form properly', () => {
      spyOn(comp, 'initForm');
      spyOn(comp, 'checksForErrors');
      const sectionData: any = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      const sectionError = [];
      comp.sectionData.data = {};
      comp.sectionData.errorsToShow = [];
      compAsAny.formData = {};
      compAsAny.sectionMetadata = ['dc.title'];

      comp.updateForm({ data: sectionData, errorsToShow: sectionError } as any);

      expect(comp.isUpdating).toBeFalsy();
      expect(comp.initForm).toHaveBeenCalled();
      expect(comp.checksForErrors).toHaveBeenCalled();
      expect(comp.sectionData.data).toEqual(sectionData);

    });

    it('should show the same errors again in a rebuilt form', () => {
      spyOn(comp, 'initForm');
      const isFormInitialized$ = new BehaviorSubject(true);
      formService.isFormInitialized.and.returnValue(isFormInitialized$);
      comp.formId = 'test';
      comp.sectionData.data = {};
      comp.sectionData.errorsToShow = parsedSectionErrors;
      sectionsServiceStub.checkSectionErrors.calls.reset();
      compAsAny.formData = {};
      compAsAny.sectionMetadata = ['dc.title'];

      comp.updateForm({ data: { 'dc.title': [new FormFieldMetadataValueObject('test')] }, errorsToShow: parsedSectionErrors } as any);
      isFormInitialized$.next(true);

      expect(comp.initForm).toHaveBeenCalled();
      expect(sectionsServiceStub.checkSectionErrors).toHaveBeenCalledWith(submissionId, sectionObject.id, 'test', parsedSectionErrors, []);
    });

    it('should update form error properly', () => {
      spyOn(comp, 'initForm');
      spyOn(comp, 'checksForErrors');
      const sectionData = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      const sectionState = {
        data: sectionData,
        errorsToShow: [{ path: '/test', message: 'test' }],
      } as any;
      comp.sectionData.data = {};
      comp.sectionData.errorsToShow = [];
      compAsAny.formData = sectionData;
      compAsAny.sectionMetadata = ['dc.title'];

      comp.updateForm(sectionState);

      expect(comp.initForm).not.toHaveBeenCalled();
      expect(comp.checksForErrors).toHaveBeenCalled();
      expect(comp.sectionData.data).toEqual(sectionData);
    });

    it('should update form error properly', () => {
      spyOn(comp, 'initForm');
      spyOn(comp, 'checksForErrors');
      const sectionData: any = {};
      const sectionErrors: any = [{ path: '/test', message: 'test' }];

      comp.updateForm({ data: sectionData, errorsToShow: sectionErrors } as any);

      expect(comp.initForm).not.toHaveBeenCalled();
      expect(comp.checksForErrors).toHaveBeenCalled();

    });

    it('should check for error', () => {
      comp.isUpdating = false;
      comp.formId = 'test';
      comp.sectionData.errorsToShow = [];
      comp.sectionData.serverValidationErrors = [];

      comp.checksForErrors(parsedSectionErrors);

      expect(sectionsServiceStub.checkSectionErrors).toHaveBeenCalledWith(
        submissionId,
        sectionObject.id,
        'test',
        parsedSectionErrors,
        [],
      );
      expect(comp.sectionData.errorsToShow).toEqual(parsedSectionErrors);
    });

    it('should return a valid status when form is valid and there are no server validation errors', () => {
      formService.isValid.and.returnValue(of(true));
      sectionsServiceStub.getSectionServerErrors.and.returnValue(of([]));
      const expected = cold('(b|)', {
        b: true,
      });

      expect(compAsAny.getSectionStatus()).toBeObservable(expected);
    });

    it('should return an invalid status when form is valid and there are server validation errors', () => {
      formService.isValid.and.returnValue(of(true));
      sectionsServiceStub.getSectionServerErrors.and.returnValue(of(parsedSectionErrors));
      const expected = cold('(b|)', {
        b: false,
      });

      expect(compAsAny.getSectionStatus()).toBeObservable(expected);
    });

    it('should return an invalid status when form is not valid and there are no server validation errors', () => {
      formService.isValid.and.returnValue(of(false));
      sectionsServiceStub.getSectionServerErrors.and.returnValue(of([]));
      const expected = cold('(b|)', {
        b: false,
      });

      expect(compAsAny.getSectionStatus()).toBeObservable(expected);
    });

    it('should subscribe to state properly', () => {
      spyOn(comp, 'updateForm');
      const formData = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      const sectionData: any = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      };
      const sectionState = {
        data: sectionData,
        errorsToShow: parsedSectionErrors,
      } as any;

      formService.getFormData.and.returnValue(of(formData));
      sectionsServiceStub.getSectionState.and.returnValue(of(sectionState));

      comp.subscriptions();

      expect(compAsAny.subs.length).toBe(2);
      expect(compAsAny.formData).toEqual(formData);
      expect(comp.updateForm).toHaveBeenCalledWith(sectionState);

    });

    it('should call dispatchOperationsFromEvent on form change', () => {
      spyOn(comp, 'hasStoredValue').and.returnValue(false);
      formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue('path');
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue('test');

      comp.onChange(dynamicFormControlEvent);

      expect(formOperationsService.dispatchOperationsFromEvent).toHaveBeenCalled();
      expect(formOperationsService.getFieldPathSegmentedFromChangeEvent).toHaveBeenCalledWith(dynamicFormControlEvent);
      expect(formOperationsService.getFieldValueFromChangeEvent).toHaveBeenCalledWith(dynamicFormControlEvent);
      expect(submissionServiceStub.dispatchSave).not.toHaveBeenCalledWith(submissionId);

    });

    it('should call dispatchSave on form change when metadata is in submission autosave configuration', () => {
      spyOn(comp, 'hasStoredValue').and.returnValue(false);
      formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue('dc.title');
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue('test');

      comp.onChange(dynamicFormControlEvent);

      expect(formOperationsService.dispatchOperationsFromEvent).toHaveBeenCalled();
      expect(formOperationsService.getFieldPathSegmentedFromChangeEvent).toHaveBeenCalledWith(dynamicFormControlEvent);
      expect(formOperationsService.getFieldValueFromChangeEvent).toHaveBeenCalledWith(dynamicFormControlEvent);
      expect(submissionServiceStub.dispatchSave).toHaveBeenCalledWith(submissionId);

    });

    it('should call dispatchSaveSection on form change when a type-bind field (e.g. dc.type) changes', () => {
      spyOn(comp, 'hasStoredValue').and.returnValue(false);
      formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue('dc.type');
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue({ value: 'Corpus' });

      comp.onChange(dynamicFormControlEvent);

      expect(submissionServiceStub.dispatchSaveSection).toHaveBeenCalledWith(submissionId, sectionObject.id);
    });

    it('should call dispatchSaveSection on form change when a sponsor value changes', () => {
      spyOn(comp, 'hasStoredValue').and.returnValue(false);
      formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue('local.sponsor');
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue({ value: 'EU' });

      comp.onChange(dynamicFormControlEvent);

      expect(submissionServiceStub.dispatchSaveSection).toHaveBeenCalledWith(submissionId, sectionObject.id);
    });

    it('should not call dispatchSaveSection on form change for a regular field', () => {
      spyOn(comp, 'hasStoredValue').and.returnValue(false);
      formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue('dc.description');
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue('some text');

      comp.onChange(dynamicFormControlEvent);

      expect(submissionServiceStub.dispatchSaveSection).not.toHaveBeenCalled();
    });

    it('should set previousValue on form focus event', () => {
      formBuilderService.hasMappedGroupValue.and.returnValue(false);
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue('test');

      comp.onFocus(dynamicFormControlEvent);

      expect(compAsAny.previousValue.path).toEqual(['test', 'path']);
      expect(compAsAny.previousValue.value).toBe('test');

      formBuilderService.hasMappedGroupValue.and.returnValue(true);
      formOperationsService.getQualdropValueMap.and.returnValue('qualdrop');

      comp.onFocus(dynamicFormControlEvent);
      expect(compAsAny.previousValue.path).toEqual(['test', 'path']);
      expect(compAsAny.previousValue.value).toBe('qualdrop');

      formBuilderService.hasMappedGroupValue.and.returnValue(false);
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue(new FormFieldMetadataValueObject('form value test'));

      comp.onFocus(dynamicFormControlEvent);
      expect(compAsAny.previousValue.path).toEqual(['test', 'path']);
      expect(compAsAny.previousValue.value).toEqual(new FormFieldMetadataValueObject('form value test'));
    });

    it('should know the stored author when it is changed again without a new focus', () => {
      const author = new FormFieldMetadataValueObject('Smith, John');
      comp.sectionData.data = {};
      formBuilderService.getPath.and.returnValue(['author', '0']);
      formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue(AUTHOR_METADATA_FIELD_NAME);
      formOperationsService.getFieldValueFromChangeEvent.and.returnValue(author);
      // the operations service forgets the previous value after every change
      formOperationsService.dispatchOperationsFromEvent.and.callFake((path, event, previousValue) => previousValue.delete());

      comp.onChange(dynamicFormControlEvent);

      expect(compAsAny.previousValue.path).toEqual(['author', '0']);
      expect(compAsAny.previousValue.value).toEqual(author);
    });

    it('should call dispatchOperationsFromEvent on form remove event', () => {
      spyOn(comp, 'hasStoredValue').and.returnValue(false);

      comp.onRemove(dynamicFormControlEvent);

      expect(formOperationsService.dispatchOperationsFromEvent).toHaveBeenCalled();

    });

    it('should check if has stored value in the section state', () => {
      comp.sectionData.data = {
        'dc.title': [new FormFieldMetadataValueObject('test')],
      } as any;

      expect(comp.hasStoredValue('dc.title', 0)).toBeTruthy();
      expect(comp.hasStoredValue('dc.title', 1)).toBeFalsy();
      expect(comp.hasStoredValue('title', 0)).toBeFalsy();

    });
  });
});

/**
 * The real form, operations service and patch queue, with a list that applies the operations as the server does.
 */
describe('SubmissionSectionFormComponent rows of a field with several inputs', () => {
  const CONTACT = 'local.contact.person';
  const EDITOR = 'dc.contributor.editor';
  const SECTION = 'traditionalpageone';

  let comp: SubmissionSectionFormComponent;
  let compAsAny: any;
  let formBuilderService: FormBuilderService;
  let formGroup: UntypedFormGroup;
  let queue: JsonPatchOperationsState;
  let server: { [field: string]: string[] };

  const field = (metadata: string, type: string, complexDefinition?: string) => ({
    fields: [{
      input: { type },
      label: metadata,
      mandatory: 'false',
      repeatable: true,
      hints: '',
      selectableMetadata: [{ metadata }],
      languageCodes: [],
      complexDefinition,
    } as FormFieldModel],
  } as FormRowModel);

  const formConfig = {
    name: SECTION,
    rows: [
      field(CONTACT, 'complex', '[{"givenname":{"name":"givenname","input-type":"text"}},{"surname":{"name":"surname","input-type":"text"}}]'),
      field(EDITOR, 'name'),
    ],
    type: 'submissionform',
  } as any;

  const sectionData = () => Object.fromEntries(Object.entries(server)
    .filter(([, values]) => values.length > 0)
    .map(([metadata, values]) => [metadata, values.map((value, place) => new FormFieldMetadataValueObject(value, null, null, null, place))])) as any;

  const rowsOf = (metadata: string) => (comp.formModel as DynamicRowArrayModel[]).find((list) => list.metadataKey === metadata);

  const type = (metadata: string, index: number, texts: string[]) => {
    const inputs = (rowsOf(metadata).groups[index].group[0] as DynamicConcatModel).group as DsDynamicInputModel[];
    texts.forEach((text, part) => {
      // the user leaves an input without a change
      const event = { ...dynamicFormControlEvent, model: inputs[part] };
      comp.onFocus(event);
      if (((inputs[part].value as any)?.value ?? inputs[part].value ?? '') !== text) {
        inputs[part].value = text;
        comp.onChange(event);
      }
    });
  };

  const empty = (metadata: string, index: number) => type(metadata, index, ['', '']);

  // the same as FormComponent does for the buttons of the rows
  const buildForm = () => formGroup = formBuilderService.createFormGroup(comp.formModel);

  const controlsOf = (metadata: string) => formGroup.get(formBuilderService.getPath(rowsOf(metadata))) as UntypedFormArray;

  const addRow = (metadata: string) => {
    const index = rowsOf(metadata).size;
    formBuilderService.insertFormArrayGroup(index, controlsOf(metadata), rowsOf(metadata));
  };

  const removeRow = (metadata: string, index: number) => {
    const context = rowsOf(metadata).groups[index];
    formBuilderService.removeFormArrayGroup(index, controlsOf(metadata), rowsOf(metadata));
    comp.onRemove({ ...dynamicFormControlEvent, type: 'remove', context, model: context.group[0] });
  };

  // the same as DsDynamicFormControlContainerComponent does, the server removes the value with the relationship
  const removeRelatedItem = (metadata: string, index: number) => {
    const context = rowsOf(metadata).groups[index];
    formBuilderService.removeFormArrayGroup(index, controlsOf(metadata), rowsOf(metadata));
    if (rowsOf(metadata).size === 0) {
      formBuilderService.addFormArrayGroup(controlsOf(metadata), rowsOf(metadata));
    }
    server[metadata].splice(index, 1);
    comp.onCustomEvent({ ...dynamicFormControlEvent, type: 'removeRelatedItem', context, model: context.group[0] });
  };

  const moveRow = (metadata: string, from: number, to: number) => {
    const arrayModel = rowsOf(metadata);
    arrayModel.moveGroup(from, to - from);
    const model = arrayModel.groups[to].group[0];
    comp.onCustomEvent({ ...dynamicFormControlEvent, model, type: 'move', $event: { previousIndex: from, index: to, arrayModel, model } });
  };

  const requests = () => (queue.sections?.children[SECTION]?.body ?? [])
    .map(({ operation }) => `${operation.op} ${operation.path.split('/').slice(3).join('/')}`);

  // The same checks as ItemMetadataValueAddPatchOperation, ItemMetadataValueReplacePatchOperation and
  // MetadataValueRemovePatchOperation do
  const save = () => {
    (queue.sections?.children[SECTION]?.body ?? []).forEach(({ operation }) => {
      const [metadata, place] = operation.path.split('/').slice(3);
      const list = server[metadata] ?? [];
      const index = Number(place);
      if (place === undefined) {
        server[metadata] = operation.op === JsonPatchOperationType.remove ? [] : operation.value.map(({ value }) => value);
      } else if (operation.op === JsonPatchOperationType.remove) {
        server[metadata] = list.filter((_, i) => i !== index);
      } else if (list.length === 0 || index > list.length - (operation.op === JsonPatchOperationType.replace ? 1 : 0)) {
        throw new Error(`500 ${operation.op} ${operation.path} of ${JSON.stringify(list)}`);
      } else {
        server[metadata] = [...list.slice(0, index), operation.value.value, ...list.slice(operation.op === JsonPatchOperationType.replace ? index + 1 : index)];
      }
    });
    queue = {};
    comp.sectionData.data = sectionData();
  };

  const init = (metadata: string, ...values: string[]) => {
    server = { [metadata]: values };
    comp.sectionData.data = sectionData();
    comp.initForm(sectionData(), [], []);
    buildForm();
  };

  beforeEach(() => {
    queue = {};
    const store = {
      dispatch: (action) => queue = jsonPatchOperationsReducer(queue, action),
      select: () => of({}),
    };
    const sectionsServiceStub: any = new SectionsServiceStub();
    sectionsServiceStub.computeSectionConfiguredMetadata = () => [CONTACT, EDITOR];
    TestBed.configureTestingModule({
      imports: [SubmissionSectionFormComponent, TranslateModule.forRoot()],
      providers: [
        { provide: Store, useValue: store },
        { provide: ConfigurationDataService, useValue: { findByPropertyName: () => createSuccessfulRemoteDataObject$({ values: [] }) } },
        { provide: FormService, useValue: getMockFormService() },
        { provide: SubmissionFormsConfigDataService, useValue: {} },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: SectionsService, useValue: sectionsServiceStub },
        { provide: ThemeService, useValue: getMockThemeService() },
        { provide: SubmissionService, useClass: SubmissionServiceStub },
        { provide: TranslateService, useValue: getMockTranslateService() },
        { provide: ObjectCacheService, useValue: {} },
        { provide: RequestService, useValue: {} },
        { provide: SubmissionObjectDataService, useValue: {} },
        { provide: 'collectionIdProvider', useValue: mockSubmissionCollectionId },
        { provide: 'sectionDataProvider', useValue: { ...sectionObject } },
        { provide: 'submissionIdProvider', useValue: mockSubmissionId },
        { provide: ChangeDetectorRef, useValue: { detectChanges: () => undefined } },
        SubmissionSectionFormComponent,
      ],
    });
    comp = TestBed.inject(SubmissionSectionFormComponent);
    compAsAny = comp;
    formBuilderService = TestBed.inject(FormBuilderService);
    compAsAny.formConfig = formConfig;
    compAsAny.pathCombiner = new JsonPatchOperationPathCombiner('sections', SECTION);
  });

  [
    { metadata: CONTACT, text: (name: string) => `${name};Sur${name}` },
    { metadata: EDITOR, text: (name: string) => `${name}, Sur${name}` },
  ].forEach(({ metadata, text }) => {
    const set = (index: number, name: string) => type(metadata, index, [name, `Sur${name}`]);
    const expectStored = (...names: string[]) => {
      save();
      expect(server[metadata]).toEqual(names.map(text));
    };

    describe(`of ${metadata}`, () => {
      beforeEach(() => init(metadata, ...['A', 'B', 'C', 'D'].map(text)));

      it('should change the right row below an emptied one', () => {
        empty(metadata, 1);
        set(2, 'X');
        expectStored('A', 'X', 'D');
      });

      it('should change the right row below an emptied one after a save', () => {
        empty(metadata, 1);
        expectStored('A', 'C', 'D');
        set(3, 'X');
        expectStored('A', 'C', 'X');
      });

      it('should keep the other rows when the first one is emptied', () => {
        empty(metadata, 0);
        expectStored('B', 'C', 'D');
      });

      it('should empty two rows', () => {
        empty(metadata, 1);
        empty(metadata, 2);
        expectStored('A', 'D');
      });

      it('should keep a change of a row when a row above it is emptied and the next one is changed', () => {
        set(1, 'X');
        empty(metadata, 0);
        set(2, 'Y');
        expectStored('X', 'Y', 'D');
      });

      it('should put a new text of an emptied row back to its place', () => {
        empty(metadata, 1);
        // the last focused row has a text, but it did not change
        type(metadata, 2, [text('C').split(/[;,] ?/)[0]]);
        set(1, 'X');
        expectStored('A', 'X', 'C', 'D');
      });

      it('should keep the other rows when the emptied first one is filled again', () => {
        empty(metadata, 0);
        set(0, 'X');
        expectStored('X', 'B', 'C', 'D');
      });

      it('should remove a row that was emptied, filled and emptied again', () => {
        empty(metadata, 1);
        set(1, 'X');
        empty(metadata, 1);
        expectStored('A', 'C', 'D');
      });

      it('should remove all values when all rows are emptied', () => {
        [0, 1, 2, 3].forEach((index) => empty(metadata, index));
        expectStored();
      });

      it('should change the right row below an emptied one after a remove and a reorder', () => {
        empty(metadata, 1);
        removeRow(metadata, 0);
        moveRow(metadata, 0, 1);
        set(2, 'X');
        save();
        expect(server[metadata].filter((value) => value)).toEqual([text('C'), text('X')]);
      });

      it('should add a text typed into a new row after a changed row was removed', () => {
        set(3, 'X');
        removeRow(metadata, 3);
        addRow(metadata);
        set(3, 'Y');
        expectStored('A', 'B', 'C', 'Y');
      });

      it('should add a text typed into a new row after a remove, a reorder and a focus of another row', () => {
        removeRow(metadata, 1);
        moveRow(metadata, 0, 2);
        addRow(metadata);
        type(metadata, 0, ['C']);
        set(3, 'X');
        expectStored('C', 'D', 'A', 'X');
      });

      it('should add a text typed into a new row after a related item was removed', () => {
        removeRelatedItem(metadata, 0);
        addRow(metadata);
        set(3, 'X');
        expectStored('B', 'C', 'D', 'X');
      });

      it('should add a text typed into an empty row after a related item above it was removed', () => {
        addRow(metadata);
        removeRelatedItem(metadata, 0);
        set(3, 'X');
        expectStored('B', 'C', 'D', 'X');
      });

      it('should change the right rows below an emptied one after a related item was removed', () => {
        empty(metadata, 1);
        save();
        removeRelatedItem(metadata, 0);
        set(1, 'X');
        set(2, 'Y');
        expectStored('X', 'Y');
      });

      it('should add a text typed into the empty row that replaces the only related item', () => {
        init(metadata, text('A'));
        removeRelatedItem(metadata, 0);
        set(0, 'X');
        expectStored('X');
      });

      it('should add a text when only an empty row is left after a remove', () => {
        init(metadata, text('A'));
        addRow(metadata);
        removeRow(metadata, 0);
        set(0, 'X');
        expectStored('X');
      });

      it('should save rows that were typed and removed before the first save', () => {
        init(metadata);
        set(0, 'A');
        addRow(metadata);
        set(1, 'B');
        removeRow(metadata, 1);
        expectStored('A');
      });

      it('should save a lower new row that is filled before the upper one', () => {
        init(metadata);
        addRow(metadata);
        set(1, 'B');
        set(0, 'A');
        expectStored('A', 'B');
      });

      it('should change the right row in a form that is rebuilt with an unsaved emptied row', () => {
        empty(metadata, 1);
        compAsAny.formData = formBuilderService.getValueFromModel(comp.formModel);
        compAsAny.submissionService.getUnsavedFields.and.returnValue(of([metadata]));
        spyOn(comp, 'hasMetadataEnrichment').and.returnValue(true);
        spyOn(comp, 'checksForErrors');
        comp.updateForm({ data: { ...sectionData(), 'dc.type': [new FormFieldMetadataValueObject('Corpus')] } } as any);
        buildForm();

        const last = rowsOf(metadata).size - 1;
        set(last, 'X');
        expectStored('A', 'C', 'X');
      });
    });
  });

  it('should send only one operation for a row that is changed twice', () => {
    init(CONTACT, 'A;SurA', 'B;SurB');
    type(CONTACT, 1, ['X', 'SurX']);
    expect(requests()).toEqual([`replace ${CONTACT}/1`]);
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
class TestComponent {}
