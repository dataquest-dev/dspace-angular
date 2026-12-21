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
} from '@angular/forms';
import {
  DynamicFormControlEvent,
  DynamicFormControlEventType,
} from '@ng-dynamic-forms/core';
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
import { RequestService } from '../../../core/data/request.service';
import { JsonPatchOperationPathCombiner } from '../../../core/json-patch/builder/json-patch-operation-path-combiner';
import { WorkflowItem } from '../../../core/submission/models/workflowitem.model';
import { WorkspaceItem } from '../../../core/submission/models/workspaceitem.model';
import { SubmissionObjectDataService } from '../../../core/submission/submission-object-data.service';
import {
  AUTOCOMPLETE_COMPLEX_PREFIX,
  DsDynamicAutocompleteModel,
} from '../../../shared/form/builder/ds-dynamic-form-ui/models/autocomplete/ds-dynamic-autocomplete.model';
import { DynamicClarinNameModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/clarin-name.model';
import { DynamicComplexModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-complex.model';
import { DynamicConcatModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-concat.model';
import { DsDynamicInputModel } from '../../../shared/form/builder/ds-dynamic-form-ui/models/ds-dynamic-input.model';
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

    describe('after a sponsor or author change', () => {
      const author = 'Novák, Jan';
      const sponsor = 'EU;101035447;European Commission;Test project;info:eu-repo/grantAgreement/EC/H2020/101035447/EU';
      const savedAuthor: any = { 'dc.contributor.author': [new FormFieldMetadataValueObject(author)] };
      const savedSponsor: any = { 'local.sponsor': [new FormFieldMetadataValueObject(sponsor)] };

      function changeSubfield(metadata: string, field: DynamicConcatModel, subfieldValue: string, fieldValue: string, picked: boolean, rowIndex = 0) {
        field.group.forEach((subfield) => subfield.parent = field);
        const subfield = field.get(0) as DsDynamicAutocompleteModel;
        subfield.value = subfieldValue;
        subfield.suggestionPicked = picked;
        formOperationsService.getArrayIndexFromEvent.and.returnValue(rowIndex);
        formOperationsService.getFieldPathSegmentedFromChangeEvent.and.returnValue(metadata);
        formOperationsService.getFieldValueFromChangeEvent.and.returnValue(new FormFieldMetadataValueObject(fieldValue));
        comp.onChange(Object.assign({}, dynamicFormControlEvent, { group: field, model: subfield }));
      }

      function authorField(): DynamicClarinNameModel {
        return new DynamicClarinNameModel({
          id: 'dc_contributor_author_CLARIN_NAME_GROUP',
          group: [
            new DsDynamicAutocompleteModel({ id: 'dc.contributor.author_CLARIN_NAME_FIRST_INPUT', metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false }),
            new DsDynamicInputModel({ id: 'dc.contributor.author_CLARIN_NAME_SECOND_INPUT', metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false }),
          ],
          separator: ',',
          repeatable: false,
          required: false,
          metadataFields: [],
          submissionId: '1234',
          hasSelectableMetadata: false,
        });
      }

      function sponsorField(): DynamicComplexModel {
        return new DynamicComplexModel({
          id: 'local_sponsor_COMPLEX_GROUP',
          group: [
            new DsDynamicAutocompleteModel({ id: 'local.sponsor_COMPLEX_INPUT_0', metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false }),
            new DsDynamicInputModel({ id: 'local.sponsor_COMPLEX_INPUT_1', metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false }),
          ],
          separator: ';',
          repeatable: false,
          required: false,
          metadataFields: [],
          submissionId: '1234',
          hasSelectableMetadata: false,
        });
      }

      beforeEach(() => {
        spyOn(comp, 'hasStoredValue').and.returnValue(false);
        spyOn(comp, 'initForm');
        spyOn(comp, 'checksForErrors');
        comp.sectionData.data = {};
        comp.sectionData.errorsToShow = [];
      });

      it('should rebuild the form once when the server returns a picked author', () => {
        // the form data already holds the joined value, so there is no metadata enrichment
        compAsAny.formData = savedAuthor;

        changeSubfield('dc.contributor.author', authorField(), author, author, true);
        comp.updateForm({ data: savedAuthor, errorsToShow: [] } as any);
        comp.updateForm({ data: savedAuthor, errorsToShow: [] } as any);

        expect(comp.initForm).toHaveBeenCalledTimes(1);
        expect(comp.initForm).toHaveBeenCalledWith(savedAuthor, [], undefined, []);
      });

      it('should rebuild the form when the server returns a picked sponsor', () => {
        compAsAny.formData = savedSponsor;

        changeSubfield('local.sponsor', sponsorField(), AUTOCOMPLETE_COMPLEX_PREFIX + ';' + sponsor, sponsor, true);
        comp.updateForm({ data: savedSponsor, errorsToShow: [] } as any);

        expect(comp.initForm).toHaveBeenCalledWith(savedSponsor, [], undefined, []);
      });

      it('should rebuild the form when a picked value was already saved', () => {
        comp.sectionData.data = savedAuthor;
        compAsAny.formData = savedAuthor;

        changeSubfield('dc.contributor.author', authorField(), author, author, true);
        comp.updateForm({ data: savedAuthor, errorsToShow: [] } as any);

        expect(comp.initForm).toHaveBeenCalled();
      });

      it('should cancel the pending rebuild when the picked value is edited afterwards', () => {
        const field = authorField();
        const editedAuthor = 'Smith, Jan';
        comp.sectionData.data = savedAuthor;

        changeSubfield('dc.contributor.author', field, author, author, true);
        changeSubfield('dc.contributor.author', field, 'Smith', editedAuthor, false);
        compAsAny.formData = { 'dc.contributor.author': [new FormFieldMetadataValueObject(editedAuthor)] };
        comp.updateForm({ data: savedAuthor, errorsToShow: [] } as any);

        expect(comp.initForm).not.toHaveBeenCalled();
      });

      it('should not rebuild the form before the server returns the picked value', () => {
        const savedTitle: any = { 'dc.title': [new FormFieldMetadataValueObject('test')] };
        compAsAny.formData = savedTitle;

        changeSubfield('dc.contributor.author', authorField(), author, author, true);
        comp.updateForm({ data: savedTitle, errorsToShow: [] } as any);

        expect(comp.initForm).not.toHaveBeenCalled();
      });

      it('should not rebuild the form after a typed last name with a comma', () => {
        const typedAuthor = 'Smith, Jr., John';
        const savedTypedAuthor: any = { 'dc.contributor.author': [new FormFieldMetadataValueObject(typedAuthor)] };
        comp.sectionData.data = savedTypedAuthor;
        compAsAny.formData = savedTypedAuthor;

        changeSubfield('dc.contributor.author', authorField(), 'Smith, Jr.', typedAuthor, false);
        comp.updateForm({ data: savedTypedAuthor, errorsToShow: [] } as any);

        expect(comp.initForm).not.toHaveBeenCalled();
      });

      it('should rebuild the form only when the picked row is saved', () => {
        const twoAuthors: any = { 'dc.contributor.author': [new FormFieldMetadataValueObject(author), new FormFieldMetadataValueObject(author)] };
        comp.sectionData.data = savedAuthor;
        compAsAny.formData = twoAuthors;

        changeSubfield('dc.contributor.author', authorField(), author, author, true, 1);
        comp.updateForm({ data: savedAuthor, errorsToShow: [] } as any);

        expect(comp.initForm).not.toHaveBeenCalled();

        comp.updateForm({ data: twoAuthors, errorsToShow: [] } as any);

        expect(comp.initForm).toHaveBeenCalledWith(twoAuthors, [], undefined, []);
      });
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
