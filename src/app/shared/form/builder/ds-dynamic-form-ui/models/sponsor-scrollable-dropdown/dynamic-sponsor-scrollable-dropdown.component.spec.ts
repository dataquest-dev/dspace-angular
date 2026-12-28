import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Injector,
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
  Validators,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import {
  DynamicFormLayoutService,
  DynamicFormsCoreModule,
  DynamicFormValidationService,
} from '@ng-dynamic-forms/core';
import { TranslateModule } from '@ngx-translate/core';
import { InfiniteScrollModule } from 'ngx-infinite-scroll';
import {
  Observable,
  Subject,
} from 'rxjs';
import { take } from 'rxjs/operators';

import { APP_DATA_SERVICES_MAP } from '../../../../../../../config/app-config.interface';
import { VocabularyEntry } from '../../../../../../core/submission/vocabularies/models/vocabulary-entry.model';
import { VocabularyOptions } from '../../../../../../core/submission/vocabularies/models/vocabulary-options.model';
import { VocabularyService } from '../../../../../../core/submission/vocabularies/vocabulary.service';
import { isNotEmpty } from '../../../../../empty.util';
import {
  mockDynamicFormLayoutService,
  mockDynamicFormValidationService,
} from '../../../../../testing/dynamic-form-mock-services';
import { createTestComponent } from '../../../../../testing/utils.test';
import { VocabularyServiceStub } from '../../../../../testing/vocabulary-service.stub';
import { DynamicComplexModel } from '../ds-dynamic-complex.model';
import { DsDynamicInputModel } from '../ds-dynamic-input.model';
import { DynamicScrollableDropdownModel } from '../scrollable-dropdown/dynamic-scrollable-dropdown.model';
import {
  DEFAULT_EU_DISPLAY_VALUE,
  DEFAULT_EU_STORAGE_VALUE,
} from '../sponsor-autocomplete/ds-dynamic-sponsor-autocomplete.model';
import { DsDynamicSponsorScrollableDropdownComponent } from './dynamic-sponsor-scrollable-dropdown.component';

export const SD_TEST_GROUP = new UntypedFormGroup({
  dropdown: new UntypedFormControl(),
});

export const SD_TEST_MODEL_CONFIG = {
  vocabularyOptions: {
    closed: false,
    name: 'common_iso_languages',
  } as VocabularyOptions,
  disabled: false,
  errorMessages: { required: 'Required field.' },
  id: 'dropdown',
  label: 'Language',
  maxOptions: 10,
  name: 'dropdown',
  placeholder: 'Language',
  readOnly: false,
  required: false,
  repeatable: false,
  value: undefined,
  metadataFields: [],
  submissionId: '1234',
  hasSelectableMetadata: false,
};

export const OWN_FUNDS_VALUE = 'Own funds';

export const FUNDING_TYPE_OPTIONS = [
  Object.assign(new VocabularyEntry(), { authority: 1, display: 'N/A', value: null }),
  Object.assign(new VocabularyEntry(), { authority: 2, display: DEFAULT_EU_DISPLAY_VALUE, value: DEFAULT_EU_STORAGE_VALUE }),
  Object.assign(new VocabularyEntry(), { authority: 2, display: OWN_FUNDS_VALUE, value: 'ownFunds' }),
];

describe('Dynamic Dynamic Sponsor Scrollable Dropdown component', () => {

  let testComp: TestComponent;
  let scrollableDropdownComp: DsDynamicSponsorScrollableDropdownComponent;
  let testFixture: ComponentFixture<TestComponent>;
  let scrollableDropdownFixture: ComponentFixture<DsDynamicSponsorScrollableDropdownComponent>;
  let html;

  const vocabularyServiceStub = new VocabularyServiceStub();
  vocabularyServiceStub.setNewPayload(FUNDING_TYPE_OPTIONS);

  // waitForAsync beforeEach
  beforeEach(waitForAsync(() => {

    TestBed.configureTestingModule({
      imports: [
        DynamicFormsCoreModule,
        FormsModule,
        InfiniteScrollModule,
        ReactiveFormsModule,
        NgbModule,
        TranslateModule.forRoot(),
        DsDynamicSponsorScrollableDropdownComponent,
        TestComponent,
      ],
      providers: [
        Injector,
        ChangeDetectorRef,
        DsDynamicSponsorScrollableDropdownComponent,
        { provide: VocabularyService, useValue: vocabularyServiceStub },
        { provide: DynamicFormLayoutService, useValue: mockDynamicFormLayoutService },
        { provide: DynamicFormValidationService, useValue: mockDynamicFormValidationService },
        { provide: APP_DATA_SERVICES_MAP, useValue: {} },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    });

  }));

  describe('', () => {
    // synchronous beforeEach
    beforeEach(() => {
      html = `
      <ds-dynamic-sponsor-scrollable-dropdown [bindId]="bindId"
                                      [group]="group"
                                      [model]="model"
                                      (blur)="onBlur($event)"
                                      (change)="onValueChange($event)"
                                      (focus)="onFocus($event)"></ds-dynamic-sponsor-scrollable-dropdown>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });

    it('should create DsDynamicSponsorScrollableDropdownComponent', inject([DsDynamicSponsorScrollableDropdownComponent], (app: DsDynamicSponsorScrollableDropdownComponent) => {

      expect(app).toBeDefined();
      expect(testComp).toBeDefined();
    }));
  });

  describe('when init model value is empty', () => {
    beforeEach(() => {

      scrollableDropdownFixture = TestBed.createComponent(DsDynamicSponsorScrollableDropdownComponent);
      scrollableDropdownComp = scrollableDropdownFixture.componentInstance; // FormComponent test instance
      scrollableDropdownComp.group = SD_TEST_GROUP;
      scrollableDropdownComp.model = new DynamicScrollableDropdownModel(SD_TEST_MODEL_CONFIG);
      scrollableDropdownFixture.detectChanges();
    });

    afterEach(() => {
      scrollableDropdownFixture.destroy();
      scrollableDropdownComp = null;
    });

    it('should init component properly', () => {
      expect(scrollableDropdownComp.optionsList).toBeDefined();
      expect(scrollableDropdownComp.optionsList).toEqual(FUNDING_TYPE_OPTIONS);
    });

    it('should set value to EU fund after EU select', () => {
      scrollableDropdownComp.setCurrentValue(DEFAULT_EU_DISPLAY_VALUE);

      expect(loadCurrentValueAsString(scrollableDropdownComp.currentValue)).toEqual(DEFAULT_EU_DISPLAY_VALUE);
    });

    it('should set value to Own fund after Own fund select', () => {
      scrollableDropdownComp.setCurrentValue(OWN_FUNDS_VALUE);

      expect(loadCurrentValueAsString(scrollableDropdownComp.currentValue)).toEqual(OWN_FUNDS_VALUE);
    });
  });

  describe('in a funding field with a project code typed by hand', () => {
    let code: DsDynamicInputModel;
    let euIdentifier: DsDynamicInputModel;

    const initWithFundingType = (option: VocabularyEntry) => {
      const type = new DynamicScrollableDropdownModel({ ...SD_TEST_MODEL_CONFIG, value: option });
      const inputs = ['code', 'organization', 'project', 'euIdentifier']
        .map((id: string) => new DsDynamicInputModel({ ...SD_TEST_MODEL_CONFIG, id, name: id } as any));
      code = inputs[0];
      code.value = '12345';
      euIdentifier = inputs[3];
      euIdentifier.hidden = option !== FUNDING_TYPE_OPTIONS[1];
      type.parent = new DynamicComplexModel({
        ...SD_TEST_MODEL_CONFIG, id: 'funding', separator: ';', group: [type, ...inputs],
      } as any);

      scrollableDropdownFixture = TestBed.createComponent(DsDynamicSponsorScrollableDropdownComponent);
      scrollableDropdownComp = scrollableDropdownFixture.componentInstance;
      scrollableDropdownComp.group = new UntypedFormGroup({ dropdown: new UntypedFormControl() });
      scrollableDropdownComp.model = type;
      scrollableDropdownFixture.detectChanges();
    };

    afterEach(() => {
      scrollableDropdownFixture.destroy();
    });

    it('should keep the code when the form opens', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[1]);

      expect(code.value).toEqual('12345');
    });

    it('should keep the code when the form sets the same funding type again', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[1]);

      scrollableDropdownComp.group.get('dropdown').setValue(Object.assign(new VocabularyEntry(), FUNDING_TYPE_OPTIONS[1]));
      scrollableDropdownComp.group.get('dropdown').setValue(DEFAULT_EU_STORAGE_VALUE);

      expect(code.value).toEqual('12345');
    });

    it('should keep all inputs when the value of the whole sponsor is set with another funding type', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[2]);
      const sponsor = scrollableDropdownComp.model.parent as DynamicComplexModel;
      const control = scrollableDropdownComp.group.get('dropdown');
      // the container of the input copies the value of the model to the control
      scrollableDropdownComp.model.valueChanges.subscribe((value) => control.setValue(value));
      const parts = () => sponsor.group.map((input: any) => input.value?.value);

      sponsor.value = 'euFunds;1;EC;Project;info:eu-repo/1';
      expect(parts()).toEqual(['euFunds', '1', 'EC', 'Project', 'info:eu-repo/1']);

      sponsor.value = 'N/A;2;Funder;Other';
      expect(parts()).toEqual(['N/A', '2', 'Funder', 'Other', undefined]);
    });

    it('should not wait for the vocabulary to know the funding type of a picked sponsor', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[2]);
      const lookup$ = new Subject<any>();
      spyOn(scrollableDropdownComp, 'getInitValueFromModel').and.returnValue(lookup$);
      const control = scrollableDropdownComp.group.get('dropdown');
      scrollableDropdownComp.model.valueChanges.subscribe((value) => control.setValue(value));

      (scrollableDropdownComp.model.parent as DynamicComplexModel).value = 'euFunds;1;EC;Project;info:eu-repo/1';
      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[2]);
      code.value = '67890';
      lookup$.next({ display: DEFAULT_EU_DISPLAY_VALUE });
      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[1]);

      expect(code.value).toEqual('');
    });

    it('should clear the code when the funding type changes to EU', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[2]);
      expect(code.value).toEqual('12345');

      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[1]);

      expect(code.value).toEqual('');
    });

    it('should not show the cleared inputs as wrong when the funding type changes', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[2]);
      const organization = new UntypedFormControl('Charles University', Validators.required);
      scrollableDropdownComp.group.addControl('organization', organization);
      organization.markAsTouched();

      scrollableDropdownFixture.debugElement.query(By.css('input.form-control')).nativeElement.click();
      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[1]);

      expect(organization.touched).toBeFalse();
    });

    it('should show the EU identifier as soon as EU is selected', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[2]);
      expect(euIdentifier.hidden).toBeTrue();

      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[1]);

      expect(euIdentifier.hidden).toBeFalse();
    });

    it('should hide the EU identifier when another funding type is selected', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[1]);
      expect(euIdentifier.hidden).toBeFalse();

      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[2]);

      expect(euIdentifier.hidden).toBeTrue();
    });

    it('should clear a stored N/A when N/A is selected', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[0]);
      expect(code.value).toEqual('12345');

      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[0]);

      expect(code.value).toEqual('');
      expect(scrollableDropdownComp.model.value).toEqual('');
    });

    it('should clear the code and the type every time N/A is selected', () => {
      initWithFundingType(FUNDING_TYPE_OPTIONS[2]);

      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[0]);
      expect(code.value).toEqual('');
      expect(scrollableDropdownComp.model.value).toEqual('');

      code.value = '67890';
      scrollableDropdownComp.model.value = FUNDING_TYPE_OPTIONS[0] as any;
      scrollableDropdownComp.onSelect(FUNDING_TYPE_OPTIONS[0]);
      expect(code.value).toEqual('');
      expect(scrollableDropdownComp.model.value).toEqual('');
    });
  });

});


/**
 * Load the component current value because currentValue in the component is observable object
 * @param currentValue$ in the SponsorScrollableComponent
 */
export function loadCurrentValueAsString(currentValue$: Observable<string>) {
  let currentValue = '';
  if (isNotEmpty(currentValue$)) {
    currentValue$.pipe(take(1)).subscribe( value => {
      currentValue = value;
    });
  }
  return currentValue;
}

// declare a test component
@Component({
  selector: 'ds-test-cmp',
  template: ``,
  imports: [
    DynamicFormsCoreModule,
    FormsModule,
    InfiniteScrollModule,
    NgbModule,
    ReactiveFormsModule,
  ],
})
class TestComponent {

  group: UntypedFormGroup = SD_TEST_GROUP;

  model = new DynamicScrollableDropdownModel(SD_TEST_MODEL_CONFIG);

  showErrorMessages = false;

}
