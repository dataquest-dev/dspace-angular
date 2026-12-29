import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  fakeAsync,
  flush,
  inject,
  TestBed,
  tick,
  waitForAsync,
} from '@angular/core/testing';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import {
  NgbModule,
  NgbTypeaheadSelectItemEvent,
} from '@ng-bootstrap/ng-bootstrap';
import {
  DynamicFormLayoutService,
  DynamicFormsCoreModule,
  DynamicFormValidationService,
} from '@ng-dynamic-forms/core';
import { TranslateModule } from '@ngx-translate/core';
import {
  of,
  Subject,
} from 'rxjs';
import { map } from 'rxjs/operators';

import { RemoteDataBuildService } from '../../../../../../core/cache/builders/remote-data-build.service';
import { ConfigurationDataService } from '../../../../../../core/data/configuration-data.service';
import { LookupRelationService } from '../../../../../../core/data/lookup-relation.service';
import { MetadataValueDataService } from '../../../../../../core/data/metadata-value-data.service';
import { RequestService } from '../../../../../../core/data/request.service';
import { HALEndpointService } from '../../../../../../core/shared/hal-endpoint.service';
import { VocabularyEntry } from '../../../../../../core/submission/vocabularies/models/vocabulary-entry.model';
import { VocabularyOptions } from '../../../../../../core/submission/vocabularies/models/vocabulary-options.model';
import { VocabularyService } from '../../../../../../core/submission/vocabularies/vocabulary.service';
import { getMockRemoteDataBuildService } from '../../../../../mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../../../../mocks/request.service.mock';
import {
  mockDynamicFormLayoutService,
  mockDynamicFormValidationService,
} from '../../../../../testing/dynamic-form-mock-services';
import { HALEndpointServiceStub } from '../../../../../testing/hal-endpoint-service.stub';
import { MockLookupRelationService } from '../../../../../testing/lookup-relation-service.mock';
import { MockMetadataValueService } from '../../../../../testing/metadata-value-data-service.mock';
import { createTestComponent } from '../../../../../testing/utils.test';
import { VocabularyServiceStub } from '../../../../../testing/vocabulary-service.stub';
import { FormFieldMetadataValueObject } from '../../../models/form-field-metadata-value.model';
import { DynamicClarinNameModel } from '../clarin-name.model';
import { DsDynamicInputModel } from '../ds-dynamic-input.model';
import { DsDynamicAutocompleteComponent } from './ds-dynamic-autocomplete.component';
import { DsDynamicAutocompleteModel } from './ds-dynamic-autocomplete.model';

let AUT_TEST_GROUP;
let AUT_TEST_MODEL_CONFIG;

/**
 * The test class for the DsDynamicAutocompleteComponent.
 */
function init() {
  AUT_TEST_GROUP = new FormGroup({
    autocomplete: new FormControl(),
  });

  AUT_TEST_MODEL_CONFIG = {
    disabled: false,
    id: 'autocomplete',
    label: 'Keywords',
    minChars: 3,
    name: 'autocomplete',
    placeholder: 'Keywords',
    readOnly: false,
    required: false,
    repeatable: false,
  };
}

describe('DsDynamicAutocompleteComponent test suite', () => {
  let testComp: TestComponent;
  let autComp: DsDynamicAutocompleteComponent;
  let testFixture: ComponentFixture<TestComponent>;
  let autFixture: ComponentFixture<DsDynamicAutocompleteComponent>;
  let html;
  let modelValue: any;

  beforeEach(waitForAsync(() => {
    const mockMetadataValueService = new MockMetadataValueService();
    const vocabularyServiceStub = new VocabularyServiceStub();
    const mockLookupRelationService = new MockLookupRelationService();
    const requestService = getMockRequestService();
    const halService = Object.assign(new HALEndpointServiceStub('url'));
    const rdbService = getMockRemoteDataBuildService();
    const configurationServiceSpy = jasmine.createSpyObj('configurationService', {
      findByPropertyName: of('hdl'),
    });
    init();
    TestBed.configureTestingModule({
      imports: [
        DynamicFormsCoreModule,
        FormsModule,
        NgbModule,
        ReactiveFormsModule,
        TranslateModule.forRoot(),
        DsDynamicAutocompleteComponent,
        TestComponent,
      ],
      providers: [
        ChangeDetectorRef,
        DsDynamicAutocompleteComponent,
        { provide: MetadataValueDataService, useValue: mockMetadataValueService },
        { provide: VocabularyService, useValue: vocabularyServiceStub },
        { provide: DynamicFormLayoutService, useValue: mockDynamicFormLayoutService },
        { provide: DynamicFormValidationService, useValue: mockDynamicFormValidationService },
        { provide: LookupRelationService, useValue: mockLookupRelationService },
        { provide: RequestService, useValue: requestService },
        { provide: HALEndpointService, useValue: halService },
        { provide: RemoteDataBuildService, useValue: rdbService },
        { provide: ConfigurationDataService, useValue: configurationServiceSpy },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    });
  }));
  describe('', () => {
    // synchronous beforeEach
    beforeEach(() => {
      init();
      html = `
      <ds-dynamic-autocomplete [bindId]="bindId"
                      [group]="group"
                      [model]="model"
                      (blur)="onBlur($event)"
                      (change)="onValueChange($event)"
                      (focus)="onFocus($event)"></ds-dynamic-autocomplete>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });
    afterEach(() => {
      testFixture.destroy();
    });
    it('should create DsDynamicAutocompleteComponent',
      inject([DsDynamicAutocompleteComponent], (app: DsDynamicAutocompleteComponent) => {

        expect(app).toBeDefined();
      }));
  });
  it('should split a picked author into the last and the first name before the change is emitted', () => {
    const lastName = new DsDynamicAutocompleteModel(AUT_TEST_MODEL_CONFIG);
    const firstName = new DsDynamicInputModel({ ...AUT_TEST_MODEL_CONFIG, id: 'first', value: 'Peter' } as any);
    const author = new DynamicClarinNameModel({ ...AUT_TEST_MODEL_CONFIG, id: 'author', separator: ',', group: [lastName, firstName] });
    author.group.forEach((subfield) => subfield.parent = author);
    autFixture = TestBed.createComponent(DsDynamicAutocompleteComponent);
    autComp = autFixture.componentInstance;
    autComp.group = AUT_TEST_GROUP;
    autComp.model = lastName;
    autFixture.detectChanges();
    const saved = [];
    autComp.change.subscribe(() => saved.push((author.value as FormFieldMetadataValueObject).value));
    const preventDefault = jasmine.createSpy('preventDefault');

    autComp.onSelectItem({ item: Object.assign(new VocabularyEntry(), { display: 'Novák, Jan', value: 'Novák, Jan' }), preventDefault });
    expect(autComp.currentValue).toEqual('Novák');
    expect(preventDefault).toHaveBeenCalled();
    autComp.onBlur(new Event('blur'));
    expect(saved).toEqual(['Novák, Jan']);

    firstName.value = 'Jana';
    expect((author.value as FormFieldMetadataValueObject).value).toEqual('Novák, Jana');
    autFixture.destroy();
  });

  it('should show only the last name in the input after a click on a suggested author', fakeAsync(() => {
    const lastName = new DsDynamicAutocompleteModel({ ...AUT_TEST_MODEL_CONFIG, vocabularyOptions: new VocabularyOptions('authors') });
    const firstName = new DsDynamicInputModel({ ...AUT_TEST_MODEL_CONFIG, id: 'first' } as any);
    const author = new DynamicClarinNameModel({ ...AUT_TEST_MODEL_CONFIG, id: 'author', separator: ',', group: [lastName, firstName] });
    author.group.forEach((subfield) => subfield.parent = author);
    autFixture = TestBed.createComponent(DsDynamicAutocompleteComponent);
    autComp = autFixture.componentInstance;
    autComp.group = AUT_TEST_GROUP;
    autComp.model = lastName;
    const suggestion = Object.assign(new VocabularyEntry(), { display: 'Novák, Jan', value: 'Novák, Jan' });
    autComp.search = (text$) => text$.pipe(map(() => [suggestion]));
    autFixture.detectChanges();
    tick();
    const input: HTMLInputElement = autFixture.nativeElement.querySelector('input');

    input.value = 'Nov';
    input.dispatchEvent(new Event('input'));
    autFixture.detectChanges();
    const option: HTMLElement = document.querySelector('ngb-typeahead-window button');
    option.click();
    autFixture.detectChanges();
    tick();

    expect(input.value).toEqual('Novák');
    expect(autComp.currentValue).toEqual('Novák');
    expect((firstName.value as any).value).toEqual('Jan');
    autFixture.destroy();
    flush();
  }));

  it('should keep an initial wrapped zero on blur and emit once when cleared', () => {
    autFixture = TestBed.createComponent(DsDynamicAutocompleteComponent);
    autComp = autFixture.componentInstance;
    autComp.group = AUT_TEST_GROUP;
    autComp.model = new DsDynamicAutocompleteModel({
      ...AUT_TEST_MODEL_CONFIG,
      value: new FormFieldMetadataValueObject(0),
    });
    autFixture.detectChanges();

    expect(autComp.currentValue).toBe(0);
    const emit = spyOn(autComp.change, 'emit');
    autComp.onBlur(new Event('blur'));
    expect(emit).not.toHaveBeenCalled();
    expect(autComp.model.value).toBe(0);

    emit.calls.reset();
    autComp.currentValue = '';
    autComp.onBlur(new Event('blur'));

    expect(emit).toHaveBeenCalledOnceWith('');
    expect(autComp.model.value).toEqual('');
    autFixture.destroy();
  });

  describe('when vocabularyOptions are set', () => {
    beforeEach(() => {

      autFixture = TestBed.createComponent(DsDynamicAutocompleteComponent);
      autComp = autFixture.componentInstance; // FormComponent test instance
      autComp.group = AUT_TEST_GROUP;
      autComp.model = new DsDynamicAutocompleteModel(AUT_TEST_MODEL_CONFIG);
      autFixture.detectChanges();
    });

    afterEach(() => {
      autFixture.destroy();
      autComp = null;
    });

    it('should init component properly', () => {
      expect(autComp.model.value).toEqual([]);
    });


    it('should search when 3+ characters is typed', fakeAsync(() => {
      spyOn((autComp as any).metadataValueService, 'findByMetadataNameAndByValue').and.callThrough();

      autComp.search(of('test')).subscribe(() => {
        expect((autComp as any).metadataValueService.findByMetadataNameAndByValue).toHaveBeenCalled();
      });
    }));

    [
      { reason: 'an ampersand', terms: ['R&D', 'a=b?c', 'C++ and more'] },
      { reason: 'a percent sign', terms: ['50%', '50% more'] },
    ].forEach(({ reason, terms }) => {
      it(`should search the whole text with ${reason} and keep searching after it`, fakeAsync(() => {
        autComp.model.autocompleteCustom = 'solr-publisher_ac';
        const requestService: any = TestBed.inject(RequestService);
        const typedText$ = new Subject<string>();
        const subscription = autComp.search(typedText$).subscribe();

        [...terms, 'plain'].forEach((term) => {
          typedText$.next(term);
          tick(300);
        });

        expect(requestService.send.calls.allArgs().map(([request]) => request.options.params.get('searchValue'))).toEqual([...terms, 'plain']);
        subscription.unsubscribe();
      }));
    });

    it('should select a results entry properly', fakeAsync(() => {
      modelValue = Object.assign(new VocabularyEntry(), { display: 'Name, Lastname', value: 1 });
      const event: NgbTypeaheadSelectItemEvent = {
        item: Object.assign(new VocabularyEntry(), {
          display: 'Name, Lastname',
          value: 1,
        }),
        preventDefault: () => {
          return;
        },
      };
      spyOn(autComp.change, 'emit');

      autComp.onSelectItem(event);

      autFixture.detectChanges();
      flush();

      expect(autComp.model.value).toEqual(modelValue.value);
      expect(autComp.currentValue).toEqual(modelValue.value);
      expect(autComp.change.emit).toHaveBeenCalled();
    }));

    it('should not change the value when Enter or a comma is typed', () => {
      const emit = spyOn(autComp.change, 'emit');
      const updateModel = spyOn(autComp, 'updateModel');

      ['', 'Smith'].forEach((text) => ['Enter', ','].forEach((key) => {
        autComp.currentValue = text;
        expect(() => autComp.onKeyUp(new KeyboardEvent('keyup', { key }))).not.toThrow();
        expect(autComp.currentValue).toEqual(text);
      }));

      expect(updateModel).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it('should store numeric zero when a suggestion displays Zero', () => {
      const event = { item: Object.assign(new VocabularyEntry(), { value: 0, display: 'Zero' }), preventDefault: () => undefined };

      autComp.onSelectItem(event);

      expect(autComp.model.value).toBe(0);
      expect(autComp.currentValue).toBe(0);
    });

    it('should ignore an unchanged numeric selection and dispatch when it is cleared', () => {
      const event = { item: Object.assign(new VocabularyEntry(), { display: 'Name, Lastname', value: 1 }), preventDefault: () => undefined };
      const emit = spyOn(autComp.change, 'emit');
      autComp.onSelectItem(event);
      autComp.currentValue = event.item;
      emit.calls.reset();

      autComp.onBlur(new Event('blur'));
      expect(emit).not.toHaveBeenCalled();

      autComp.currentValue = '';
      autComp.onBlur(new Event('blur'));

      expect(emit).toHaveBeenCalledOnceWith('');
      expect(autComp.model.value).toEqual('');
    });

    it('should normalize object value to string on blur', () => {
      spyOn(autComp.change, 'emit');
      autComp.currentValue = { value: 'aig', display: 'Alumu-Tesu' };

      autComp.onBlur(new Event('blur'));

      expect(autComp.model.value).toEqual('aig');
      expect(autComp.change.emit).toHaveBeenCalledWith('aig');
    });

    it('should not emit change on blur when the value did not change', () => {
      spyOn(autComp.change, 'emit');
      autComp.onBlur(new Event('blur'));

      autComp.model.value = 'Smith, John';
      autComp.currentValue = 'Smith, John';
      autComp.onBlur(new Event('blur'));

      expect(autComp.change.emit).not.toHaveBeenCalled();
    });

    it('should emit blur on blur, also when the value did not change', () => {
      spyOn(autComp.blur, 'emit');
      const event = new Event('blur');

      autComp.onBlur(event);

      expect(autComp.blur.emit).toHaveBeenCalledWith(event);
    });

    it('should emit change on blur when the typed value changed', () => {
      spyOn(autComp.change, 'emit');
      autComp.model.value = 'Smith, John';
      autComp.currentValue = 'Smith, Jane';

      autComp.onBlur(new Event('blur'));

      expect(autComp.model.value).toEqual('Smith, Jane');
      expect(autComp.change.emit).toHaveBeenCalledWith('Smith, Jane');
    });

    it('should format string values as-is', () => {
      expect(autComp.formatter('aig')).toEqual('aig');
    });

    it('should format object values using value first', () => {
      expect(autComp.formatter({ value: 'aig', display: 'Alumu-Tesu' })).toEqual('aig');
    });

    it('should format object values using display fallback', () => {
      expect(autComp.formatter({ display: 'Alumu-Tesu' })).toEqual('Alumu-Tesu');
    });

    it('should escape markup in the suggestions', () => {
      const suggestion: any = Object.assign(new VocabularyEntry(), { display: 'A & B <img src="x">', value: 1 });
      expect(autComp.suggestionFormatter(suggestion)).toEqual('A &amp; B &lt;img src=&quot;x&quot;&gt;');
    });
  });
});

// declare a test component
@Component({
  selector: 'ds-test-cmp',
  template: ``,
})
class TestComponent {
  group: FormGroup = AUT_TEST_GROUP;
  model = new DsDynamicAutocompleteModel(AUT_TEST_MODEL_CONFIG);
  showErrorMessages = false;
}


