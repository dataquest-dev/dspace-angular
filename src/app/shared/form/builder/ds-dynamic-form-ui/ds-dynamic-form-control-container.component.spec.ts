import {
  CUSTOM_ELEMENTS_SCHEMA,
  DebugElement,
  NgZone,
  SimpleChange,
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
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import {
  DYNAMIC_FORM_CONTROL_MAP_FN,
  DynamicCheckboxGroupModel,
  DynamicCheckboxModel,
  DynamicColorPickerModel,
  DynamicDatePickerModel,
  DynamicEditorModel,
  DynamicFileUploadModel,
  DynamicFormArrayModel,
  DynamicFormControlEvent,
  DynamicFormControlModel,
  DynamicFormGroupModel,
  DynamicFormLayoutService,
  DynamicFormsCoreModule,
  DynamicFormService,
  DynamicInputModel,
  DynamicRadioGroupModel,
  DynamicRatingModel,
  DynamicSelectModel,
  DynamicSliderModel,
  DynamicSwitchModel,
  DynamicTextAreaModel,
  DynamicTimePickerModel,
  MATCH_VISIBLE,
  OR_OPERATOR,
} from '@ng-dynamic-forms/core';
import {
  DynamicNGBootstrapCalendarComponent,
  DynamicNGBootstrapCheckboxComponent,
  DynamicNGBootstrapCheckboxGroupComponent,
  DynamicNGBootstrapInputComponent,
  DynamicNGBootstrapRadioGroupComponent,
  DynamicNGBootstrapSelectComponent,
  DynamicNGBootstrapTextAreaComponent,
  DynamicNGBootstrapTimePickerComponent,
} from '@ng-dynamic-forms/ui-ng-bootstrap';
import { Actions } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import { provideEnvironmentNgxMask } from 'ngx-mask';
import {
  of,
  ReplaySubject,
} from 'rxjs';

import {
  APP_CONFIG,
  APP_DATA_SERVICES_MAP,
} from '../../../../../config/app-config.interface';
import { environment } from '../../../../../environments/environment';
import { RelationshipDataService } from '../../../../core/data/relationship-data.service';
import { Item } from '../../../../core/shared/item.model';
import { WorkspaceItem } from '../../../../core/submission/models/workspaceitem.model';
import { SubmissionObjectDataService } from '../../../../core/submission/submission-object-data.service';
import { VocabularyOptions } from '../../../../core/submission/vocabularies/models/vocabulary-options.model';
import {
  SaveForLaterSubmissionFormErrorAction,
  SaveSubmissionFormErrorAction,
  SaveSubmissionFormSuccessAction,
  SaveSubmissionSectionFormErrorAction,
  SaveSubmissionSectionFormSuccessAction,
} from '../../../../submission/objects/submission-objects.actions';
import { SubmissionService } from '../../../../submission/submission.service';
import { LiveRegionService } from '../../../live-region/live-region.service';
import { getLiveRegionServiceStub } from '../../../live-region/live-region.service.stub';
import { SelectableListService } from '../../../object-list/selectable-list/selectable-list.service';
import { createSuccessfulRemoteDataObject } from '../../../remote-data.utils';
import { FormBuilderService } from '../form-builder.service';
import { DsDynamicFormControlContainerComponent } from './ds-dynamic-form-control-container.component';
import { dsDynamicFormControlMapFn } from './ds-dynamic-form-control-map-fn';
import { DsDynamicTypeBindRelationService } from './ds-dynamic-type-bind-relation.service';
import { DsDynamicFormArrayComponent } from './models/array-group/dynamic-form-array.component';
import { DsDatePickerComponent } from './models/date-picker/date-picker.component';
import { DynamicDsDatePickerModel } from './models/date-picker/date-picker.model';
import { DsDatePickerInlineComponent } from './models/date-picker-inline/dynamic-date-picker-inline.component';
import { DynamicQualdropModel } from './models/ds-dynamic-qualdrop.model';
import { DsDynamicFormGroupComponent } from './models/form-group/dynamic-form-group.component';
import { DsDynamicListComponent } from './models/list/dynamic-list.component';
import { DynamicListCheckboxGroupModel } from './models/list/dynamic-list-checkbox-group.model';
import { DynamicListRadioGroupModel } from './models/list/dynamic-list-radio-group.model';
import { DsDynamicLookupComponent } from './models/lookup/dynamic-lookup.component';
import { DynamicLookupModel } from './models/lookup/dynamic-lookup.model';
import { DynamicLookupNameModel } from './models/lookup/dynamic-lookup-name.model';
import { DsDynamicOneboxComponent } from './models/onebox/dynamic-onebox.component';
import { DynamicOneboxModel } from './models/onebox/dynamic-onebox.model';
import { DsDynamicRelationGroupComponent } from './models/relation-group/dynamic-relation-group.components';
import { DynamicRelationGroupModel } from './models/relation-group/dynamic-relation-group.model';
import { DsDynamicScrollableDropdownComponent } from './models/scrollable-dropdown/dynamic-scrollable-dropdown.component';
import { DynamicScrollableDropdownModel } from './models/scrollable-dropdown/dynamic-scrollable-dropdown.model';
import { DsDynamicTagComponent } from './models/tag/dynamic-tag.component';
import { DynamicTagModel } from './models/tag/dynamic-tag.model';

function getMockDsDynamicTypeBindRelationService(): DsDynamicTypeBindRelationService {
  return jasmine.createSpyObj('DsDynamicTypeBindRelationService', {
    getRelatedFormModel: jasmine.createSpy('getRelatedFormModel'),
    matchesCondition: jasmine.createSpy('matchesCondition'),
    subscribeRelations: jasmine.createSpy('subscribeRelations'),
  });
}

describe('DsDynamicFormControlContainerComponent test suite', () => {

  const vocabularyOptions: VocabularyOptions = {
    name: 'type_programme',
    closed: false,
  };
  const formModel = [
    new DynamicCheckboxModel({ id: 'checkbox' }),
    new DynamicCheckboxGroupModel({ id: 'checkboxGroup', group: [] }),
    new DynamicColorPickerModel({ id: 'colorpicker' }),
    new DynamicDatePickerModel({ id: 'datepicker' }),
    new DynamicEditorModel({ id: 'editor' }),
    new DynamicFileUploadModel({ id: 'upload', url: '' }),
    new DynamicFormArrayModel({ id: 'formArray', groupFactory: () => [] }),
    new DynamicFormGroupModel({ id: 'formGroup', group: [] }),
    new DynamicInputModel({ id: 'input', maxLength: 51 }),
    new DynamicRadioGroupModel({ id: 'radioGroup' }),
    new DynamicRatingModel({ id: 'rating' }),
    new DynamicSelectModel({
      id: 'select',
      options: [{ value: 'One' }, { value: 'Two' }],
      value: 'One',
    }),
    new DynamicSliderModel({ id: 'slider' }),
    new DynamicSwitchModel({ id: 'switch' }),
    new DynamicTextAreaModel({ id: 'textarea' }),
    new DynamicTimePickerModel({ id: 'timepicker' }),
    new DynamicOneboxModel({
      id: 'typeahead',
      metadataFields: [],
      repeatable: false,
      submissionId: '1234',
      hasSelectableMetadata: false,
      typeBindRelations: [{
        match: MATCH_VISIBLE,
        operator: OR_OPERATOR,
        when: [{ id: 'dc.type', value: 'Book' }],
      }],
    }),
    new DynamicScrollableDropdownModel({
      id: 'scrollableDropdown',
      vocabularyOptions: vocabularyOptions,
      metadataFields: [],
      repeatable: false,
      submissionId: '1234',
      hasSelectableMetadata: false,
    }),
    new DynamicTagModel({
      id: 'tag',
      metadataFields: [],
      repeatable: false,
      submissionId: '1234',
      hasSelectableMetadata: false,
    }),
    new DynamicListCheckboxGroupModel({
      id: 'checkboxList',
      vocabularyOptions: vocabularyOptions,
      repeatable: true,
      required: false,
    }),
    new DynamicListRadioGroupModel({
      id: 'radioList',
      vocabularyOptions: vocabularyOptions,
      repeatable: false,
      required: false,
    }),
    new DynamicRelationGroupModel({
      submissionId: '1234',
      id: 'relationGroup',
      formConfiguration: [],
      mandatoryField: '',
      name: 'relationGroup',
      relationFields: [],
      scopeUUID: '',
      submissionScope: '',
      repeatable: false,
      metadataFields: [],
      hasSelectableMetadata: false,
    }),
    new DynamicDsDatePickerModel({ id: 'datepicker', repeatable: false }),
    new DynamicLookupModel({
      id: 'lookup',
      metadataFields: [],
      repeatable: false,
      submissionId: '1234',
      hasSelectableMetadata: false,
    }),
    new DynamicLookupNameModel({
      id: 'lookupName',
      metadataFields: [],
      repeatable: false,
      submissionId: '1234',
      hasSelectableMetadata: false,
    }),
    new DynamicQualdropModel({ id: 'combobox', readOnly: false, required: false }),
  ];
  const testModel = formModel[8];
  let formGroup: UntypedFormGroup;
  let fixture: ComponentFixture<DsDynamicFormControlContainerComponent>;
  let component: DsDynamicFormControlContainerComponent;
  let debugElement: DebugElement;
  let testElement: DebugElement;
  const testItem: Item = new Item();
  const testWSI: WorkspaceItem = new WorkspaceItem();
  testWSI.item = of(createSuccessfulRemoteDataObject(testItem));
  const actions$: ReplaySubject<any> = new ReplaySubject<any>(1);

  const renderer = jasmine.createSpyObj('Renderer2', ['setAttribute']);

  beforeEach(waitForAsync(() => {

    TestBed.configureTestingModule({

      imports: [
        FormsModule,
        ReactiveFormsModule,
        NgbModule,
        DynamicFormsCoreModule,
        TranslateModule.forRoot(),
      ],
      providers: [
        provideEnvironmentNgxMask(),
        DsDynamicFormControlContainerComponent,
        DynamicFormService,
        { provide: DsDynamicTypeBindRelationService, useValue: getMockDsDynamicTypeBindRelationService() },
        { provide: RelationshipDataService, useValue: {} },
        { provide: SelectableListService, useValue: {} },
        { provide: Store, useValue: {} },
        { provide: RelationshipDataService, useValue: {} },
        { provide: SelectableListService, useValue: {} },
        { provide: FormBuilderService, useValue: {} },
        { provide: SubmissionService, useValue: {} },
        {
          provide: SubmissionObjectDataService,
          useValue: {
            findById: () => of(createSuccessfulRemoteDataObject(testWSI)),
          },
        },
        { provide: APP_CONFIG, useValue: environment },
        { provide: APP_DATA_SERVICES_MAP, useValue: {} },
        { provide: DYNAMIC_FORM_CONTROL_MAP_FN, useValue: dsDynamicFormControlMapFn },
        { provide: LiveRegionService, useValue: getLiveRegionServiceStub() },
        { provide: Actions, useValue: actions$ },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents().then(() => {

      fixture = TestBed.createComponent(DsDynamicFormControlContainerComponent);

      const ngZone = TestBed.inject(NgZone);


      spyOn(ngZone, 'runOutsideAngular').and.callFake((fn) => fn());
      component = fixture.componentInstance;
      debugElement = fixture.debugElement;
    });
  }));

  beforeEach(inject([DynamicFormService, FormBuilderService], (service: DynamicFormService, formBuilderService: FormBuilderService) => {

    formGroup = service.createFormGroup(formModel);

    component.group = formGroup;
    component.model = testModel;

    component.ngOnChanges({

      group: new SimpleChange(null, component.group, true),
      model: new SimpleChange(null, component.model, true),
    });

    fixture.detectChanges();
    renderer.setAttribute.calls.reset();
    testElement = debugElement.query(By.css(`input[id='${testModel.id}']`));
  }));

  it('should initialize correctly', () => {
    expect(component.context).toBeNull();
    expect(component.control instanceof UntypedFormControl).toBe(true);
    expect(component.group instanceof UntypedFormGroup).toBe(true);
    expect(component.model instanceof DynamicFormControlModel).toBe(true);
    expect(component.hasErrorMessaging).toBe(false);

    expect(component.onControlValueChanges).toBeDefined();
    expect(component.onModelDisabledUpdates).toBeDefined();
    expect(component.onModelValueUpdates).toBeDefined();

    expect(component.blur).toBeDefined();
    expect(component.change).toBeDefined();
    expect(component.focus).toBeDefined();

    expect(component.componentType).toBe(DynamicNGBootstrapInputComponent);
  });

  it('should have an input element', () => {

    expect(testElement instanceof DebugElement).toBe(true);
  });

  it('should listen to native blur events', () => {

    spyOn(component, 'onBlur');

    testElement.triggerEventHandler('blur', null);

    expect(component.onBlur).toHaveBeenCalled();
  });

  it('should listen to native focus events', () => {

    spyOn(component, 'onFocus');

    testElement.triggerEventHandler('focus', null);

    expect(component.onFocus).toHaveBeenCalled();
  });

  it('should listen to native change event', () => {

    spyOn(component, 'onChange');

    testElement.triggerEventHandler('change', null);

    expect(component.onChange).toHaveBeenCalled();
  });

  it('should update model value when control value changes', () => {

    spyOn(component, 'onControlValueChanges');

    component.control.setValue('test');

    expect(component.onControlValueChanges).toHaveBeenCalled();
  });

  it('should update control value when model value changes', () => {

    spyOn(component, 'onModelValueUpdates');

    (testModel as DynamicInputModel).value = 'test';

    expect(component.onModelValueUpdates).toHaveBeenCalled();
  });

  it('should update control activation when model disabled property changes', () => {

    spyOn(component, 'onModelDisabledUpdates');

    testModel.disabled = true;

    expect(component.onModelDisabledUpdates).toHaveBeenCalled();
  });

  it('should map a form control model to a form control component', () => {
    const testFn = dsDynamicFormControlMapFn;
    expect(testFn(formModel[0])).toEqual(DynamicNGBootstrapCheckboxComponent);
    expect(testFn(formModel[1])).toEqual(DynamicNGBootstrapCheckboxGroupComponent);
    expect(testFn(formModel[2])).toBeNull();
    expect(testFn(formModel[3])).toEqual(DsDatePickerInlineComponent);
    (formModel[3] as DynamicDatePickerModel).inline = true;
    expect(testFn(formModel[3])).toEqual(DynamicNGBootstrapCalendarComponent);
    expect(testFn(formModel[4])).toBeNull();
    expect(testFn(formModel[5])).toBeNull();
    expect(testFn(formModel[6])).toEqual(DsDynamicFormArrayComponent);
    expect(testFn(formModel[7])).toEqual(DsDynamicFormGroupComponent);
    expect(testFn(formModel[8])).toEqual(DynamicNGBootstrapInputComponent);
    expect(testFn(formModel[9])).toEqual(DynamicNGBootstrapRadioGroupComponent);
    expect(testFn(formModel[10])).toBeNull();
    expect(testFn(formModel[11])).toEqual(DynamicNGBootstrapSelectComponent);
    expect(testFn(formModel[12])).toBeNull();
    expect(testFn(formModel[13])).toBeNull();
    expect(testFn(formModel[14])).toEqual(DynamicNGBootstrapTextAreaComponent);
    expect(testFn(formModel[15])).toEqual(DynamicNGBootstrapTimePickerComponent);
    expect(testFn(formModel[16])).toEqual(DsDynamicOneboxComponent);
    expect(testFn(formModel[17])).toEqual(DsDynamicScrollableDropdownComponent);
    expect(testFn(formModel[18])).toEqual(DsDynamicTagComponent);
    expect(testFn(formModel[19])).toEqual(DsDynamicListComponent);
    expect(testFn(formModel[20])).toEqual(DsDynamicListComponent);
    expect(testFn(formModel[21])).toEqual(DsDynamicRelationGroupComponent);
    expect(testFn(formModel[22])).toEqual(DsDatePickerComponent);
    expect(testFn(formModel[23])).toEqual(DsDynamicLookupComponent);
    expect(testFn(formModel[24])).toEqual(DsDynamicLookupComponent);
    expect(testFn(formModel[25])).toEqual(DsDynamicFormGroupComponent);
  });

  it('should announce an error message with its parameters', () => {
    const instant = spyOn(TestBed.inject(TranslateService), 'instant').and.returnValue('message');
    spyOnProperty(component, 'errorMessages').and.returnValue(['error.validation.pattern']);
    component.model.validators = { pattern: '[a-z]+' } as any;
    (component as any).liveRegionErrorMessagesShownAlready = false;

    component.announceErrorMessages();

    expect(instant).toHaveBeenCalledWith('error.validation.pattern', component.model.validators);
  });

  describe('store action subscriptions', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call announceErrorMessages on SAVE_SUBMISSION_FORM_SUCCESS', () => {
      spyOn(component, 'announceErrorMessages');
      actions$.next(new SaveSubmissionFormSuccessAction('1234', [] as any));
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });

    it('should call announceErrorMessages on SAVE_SUBMISSION_SECTION_FORM_SUCCESS', () => {
      spyOn(component, 'announceErrorMessages');
      actions$.next(new SaveSubmissionSectionFormSuccessAction('1234', [] as any));
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });

    it('should call announceErrorMessages on SAVE_SUBMISSION_FORM_ERROR', () => {
      spyOn(component, 'announceErrorMessages');
      actions$.next(new SaveSubmissionFormErrorAction('1234'));
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });

    it('should call announceErrorMessages on SAVE_FOR_LATER_SUBMISSION_FORM_ERROR', () => {
      spyOn(component, 'announceErrorMessages');
      actions$.next(new SaveForLaterSubmissionFormErrorAction('1234'));
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });

    it('should call announceErrorMessages on SAVE_SUBMISSION_SECTION_FORM_ERROR', () => {
      spyOn(component, 'announceErrorMessages');
      actions$.next(new SaveSubmissionSectionFormErrorAction('1234'));
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });
  });

  it('should tell which row was removed together with its related item', () => {
    const service = TestBed.inject(DynamicFormService);
    Object.assign(TestBed.inject(FormBuilderService), {
      getPath: () => ['rows'],
      removeFormArrayGroup: service.removeFormArrayGroup,
    });
    const list = new DynamicFormArrayModel({
      id: 'rows',
      initialCount: 3,
      groupFactory: () => [new DynamicInputModel({ id: 'row' })],
    });
    component.group = service.createFormGroup([list]).get(['rows', 1]) as UntypedFormGroup;
    component.context = list.groups[1];
    component.model = list.groups[1].group[0];
    let event: DynamicFormControlEvent;
    component.customEvent.subscribe((emitted) => event = emitted);

    component.onRemove();

    expect(list.size).toBe(2);
    expect(event.type).toBe('removeRelatedItem');
    expect(event.context.index).toBe(1);
    expect(event.model).toBe(component.model);
  });

  it('should not show a label if is a checkbox or a date field', () => {
    const checkboxLabel =  fixture.debugElement.query(By.css('#label_' + formModel[0].id));
    const dsDatePickerLabel =  fixture.debugElement.query(By.css('#label_' + formModel[22].id));

    expect(checkboxLabel).toBeNull();
    expect(dsDatePickerLabel).toBeNull();
  });

  it('should not call handleAriaLabelForLibraryComponents if is SSR', () => {
    (component as any).platformId = 'server';
    (component as any).componentRef = {
      instance: new DynamicNGBootstrapInputComponent(null, null),
      location: { nativeElement: document.createElement('div') },
    } as any;
    fixture.detectChanges();

    (component as any).handleAriaLabelForLibraryComponents();

    expect(renderer.setAttribute).not.toHaveBeenCalled();
  });

  it('should set aria-label when valid input and additional property ariaLabel exist and is on browser', () => {
    (component as any).platformId = 'browser';
    const inputEl = document.createElement('input');
    const hostEl = {
      querySelector: jasmine.createSpy('querySelector').and.returnValue(inputEl),
    };

    (component as any).componentRef = {
      instance: new DynamicNGBootstrapInputComponent(null, null),
      location: { nativeElement: hostEl },
    } as any;
    (component as any).renderer = renderer;
    component.model = { additional: { ariaLabel: 'Accessible Label' } } as any;
    fixture.detectChanges();
    (component as any).handleAriaLabelForLibraryComponents();
    expect(renderer.setAttribute).toHaveBeenCalledWith(inputEl, 'aria-label', 'Accessible Label');
  });

  it('should translate the aria-label of a select', () => {
    const translateService = TestBed.inject(TranslateService);
    translateService.setTranslation('en', { 'select.label': 'Support level' });
    translateService.use('en');
    const model = new DynamicSelectModel({ id: 'select', label: 'select.label', options: [{ value: 'One' }] });
    const selectFixture = TestBed.createComponent(DsDynamicFormControlContainerComponent);
    selectFixture.componentInstance.group = formGroup;
    selectFixture.componentInstance.model = model;
    selectFixture.componentInstance.ngOnChanges({
      group: new SimpleChange(null, formGroup, true),
      model: new SimpleChange(null, model, true),
    });
    selectFixture.detectChanges();

    expect(selectFixture.nativeElement.querySelector('select').getAttribute('aria-label')).toBe('Support level');
  });

  it('should keep the aria-label of an input that is re-created to show errors', () => {
    const inputModel = testModel as DynamicInputModel;
    const additional = inputModel.additional;
    inputModel.additional = { ariaLabel: 'Accessible Label' };
    spyOnProperty(component, 'showErrorMessages').and.returnValue(true);
    (component as any).showErrorMessagesPreviousStage = false;

    fixture.detectChanges();
    inputModel.additional = additional;

    const input = debugElement.query(By.css('input')).nativeElement;
    expect(input).not.toBe(testElement.nativeElement);
    expect(input.getAttribute('aria-label')).toEqual('Accessible Label');
  });

  describe('when error messages start to show', () => {
    beforeEach(() => {
      spyOn(component as any, 'destroyFormControlComponent');
      spyOn(component as any, 'createFormControlComponent');
      spyOn(component, 'announceErrorMessages');
      spyOnProperty(component, 'showErrorMessages').and.returnValue(true);
      (component as any).showErrorMessagesPreviousStage = false;
    });

    it('should re-create the component of a single input', () => {
      component.ngDoCheck();

      expect((component as any).destroyFormControlComponent).toHaveBeenCalled();
      expect((component as any).createFormControlComponent).toHaveBeenCalled();
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });

    it('should keep the component of a group, so the input the user is typing in survives', () => {
      component.model = new DynamicFormGroupModel({ id: 'complexGroup', group: [] });

      component.ngDoCheck();

      expect((component as any).destroyFormControlComponent).not.toHaveBeenCalled();
      expect((component as any).createFormControlComponent).not.toHaveBeenCalled();
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });

    it('should keep the component of a date, so the focus can move on inside of it', () => {
      component.model = new DynamicDsDatePickerModel({ id: 'date', repeatable: false } as any);

      component.ngDoCheck();

      expect((component as any).destroyFormControlComponent).not.toHaveBeenCalled();
      expect((component as any).createFormControlComponent).not.toHaveBeenCalled();
      expect(component.announceErrorMessages).toHaveBeenCalled();
    });
  });

  describe('unique id generation', () => {
    afterEach(() => {
      DsDynamicFormControlContainerComponent.resetIdCounters();
    });

    it('should return the base element ID for the first instance of a given id', () => {
      expect(component.id).toBe(component.model.id);
    });

    it('should return a suffixed ID for the second instance of the same base id', () => {
      expect(component.id).toBe('input');

      const secondComponent = Object.create(component);
      secondComponent._cachedId = undefined;
      secondComponent._baseId = undefined;
      secondComponent.model = new DynamicInputModel({ id: 'input' });
      expect(secondComponent.id).toBe('input_1');
    });

    it('should not interfere between different base ids', () => {
      expect(component.id).toBe('input');

      const otherComponent = Object.create(component);
      otherComponent._cachedId = undefined;
      otherComponent._baseId = undefined;
      otherComponent.model = new DynamicInputModel({ id: 'email' });
      expect(otherComponent.id).toBe('email');
    });

    it('should return the same id on repeated access (idempotent)', () => {
      const first = component.id;
      const second = component.id;
      expect(first).toBe(second);
    });

    it('should remove the id state entry so the next instance reuses the base id', () => {
      expect(component.id).toBe('input');

      component.ngOnDestroy();

      const newComponent = Object.create(component);
      newComponent._cachedId = undefined;
      newComponent._baseId = undefined;
      newComponent.model = new DynamicInputModel({ id: 'input' });
      expect(newComponent.id).toBe('input');
    });

    it('should keep the id state entry when other instances with the same base id are still active', () => {
      expect(component.id).toBe('input');

      const secondComponent = Object.create(component);
      secondComponent._cachedId = undefined;
      secondComponent._baseId = undefined;
      secondComponent.model = new DynamicInputModel({ id: 'input' });
      expect(secondComponent.id).toBe('input_1');

      component.ngOnDestroy();

      const thirdComponent = Object.create(component);
      thirdComponent._cachedId = undefined;
      thirdComponent._baseId = undefined;
      thirdComponent.model = new DynamicInputModel({ id: 'input' });
      expect(thirdComponent.id).toBe('input_2');
    });

    it('should render distinct input ids and a matching label[for] for two containers sharing a base id',
      inject([DynamicFormService], (service: DynamicFormService) => {
        const render = (): ComponentFixture<DsDynamicFormControlContainerComponent> => {
          const duplicatedModel = new DynamicInputModel({ id: 'duplicated', label: 'Duplicated' });
          const duplicatedFixture = TestBed.createComponent(DsDynamicFormControlContainerComponent);
          const duplicatedComponent = duplicatedFixture.componentInstance;
          duplicatedComponent.group = service.createFormGroup([duplicatedModel]);
          duplicatedComponent.model = duplicatedModel;
          duplicatedComponent.ngOnChanges({
            group: new SimpleChange(null, duplicatedComponent.group, true),
            model: new SimpleChange(null, duplicatedComponent.model, true),
          });
          duplicatedFixture.detectChanges();
          return duplicatedFixture;
        };

        const firstFixture = render();
        const secondFixture = render();

        const firstInput = firstFixture.debugElement.query(By.css('input')).nativeElement;
        const secondInput = secondFixture.debugElement.query(By.css('input')).nativeElement;
        const firstLabel = firstFixture.debugElement.query(By.css('label')).nativeElement;
        const secondLabel = secondFixture.debugElement.query(By.css('label')).nativeElement;

        expect(firstInput.id).not.toEqual(secondInput.id);
        expect(firstLabel.id).not.toEqual(secondLabel.id);
        expect(firstLabel.htmlFor).toEqual(firstInput.id);
        expect(secondLabel.htmlFor).toEqual(secondInput.id);
      }));

    it('should keep an id that already carries a form-array row index live instead of caching it',
      inject([DynamicFormLayoutService], (layoutService: DynamicFormLayoutService) => {
        const getElementId = spyOn(layoutService, 'getElementId').and.returnValue('array-0-input');

        expect(component.id).toBe('array-0-input');

        getElementId.and.returnValue('array-1-input');

        expect(component.id).toBe('array-1-input');

        // the child must not get a frozen own id either, or it would stop following the row index
        (component as any).createFormControlComponent();

        expect(Object.getOwnPropertyDescriptor((component as any).componentRef.instance, 'id')).toBeUndefined();
      }));
  });

});
