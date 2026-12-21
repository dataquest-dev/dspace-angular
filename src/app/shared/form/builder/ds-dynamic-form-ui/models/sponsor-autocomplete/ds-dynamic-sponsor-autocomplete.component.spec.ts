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
  waitForAsync,
} from '@angular/core/testing';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import {
  DynamicFormLayoutService,
  DynamicFormsCoreModule,
  DynamicFormValidationService,
} from '@ng-dynamic-forms/core';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';

import { RemoteDataBuildService } from '../../../../../../core/cache/builders/remote-data-build.service';
import { ConfigurationDataService } from '../../../../../../core/data/configuration-data.service';
import { LookupRelationService } from '../../../../../../core/data/lookup-relation.service';
import { MetadataValueDataService } from '../../../../../../core/data/metadata-value-data.service';
import { RequestService } from '../../../../../../core/data/request.service';
import { ExternalSourceEntry } from '../../../../../../core/shared/external-source-entry.model';
import { HALEndpointService } from '../../../../../../core/shared/hal-endpoint.service';
import { VocabularyService } from '../../../../../../core/submission/vocabularies/vocabulary.service';
import { getMockRemoteDataBuildService } from '../../../../../mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../../../../mocks/request.service.mock';
import { getMockTranslateService } from '../../../../../mocks/translate.service.mock';
import {
  mockDynamicFormLayoutService,
  mockDynamicFormValidationService,
} from '../../../../../testing/dynamic-form-mock-services';
import { HALEndpointServiceStub } from '../../../../../testing/hal-endpoint-service.stub';
import { MockLookupRelationService } from '../../../../../testing/lookup-relation-service.mock';
import { MockMetadataValueService } from '../../../../../testing/metadata-value-data-service.mock';
import { createTestComponent } from '../../../../../testing/utils.test';
import { VocabularyServiceStub } from '../../../../../testing/vocabulary-service.stub';
import { DsDynamicSponsorAutocompleteComponent } from './ds-dynamic-sponsor-autocomplete.component';
import { DsDynamicSponsorAutocompleteModel } from './ds-dynamic-sponsor-autocomplete.model';

let AUT_TEST_GROUP;
let AUT_TEST_MODEL_CONFIG;

/**
 * The test class for the DsDynamicSponsorAutocompleteComponent.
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
    autocompleteCustom: null,
  };
}

describe('DsDynamicSponsorAutocompleteComponent test suite', () => {
  let testComp: TestComponent;
  let autComp: DsDynamicSponsorAutocompleteComponent;
  let testFixture: ComponentFixture<TestComponent>;
  let autFixture: ComponentFixture<DsDynamicSponsorAutocompleteComponent>;
  let html;

  beforeEach(waitForAsync(() => {
    const mockMetadataValueService = new MockMetadataValueService();
    const vocabularyServiceStub = new VocabularyServiceStub();
    const mockLookupRelationService = new MockLookupRelationService();
    const mockTranslateService = getMockTranslateService();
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
        DsDynamicSponsorAutocompleteComponent,
        TestComponent,
      ],
      providers: [
        ChangeDetectorRef,
        DsDynamicSponsorAutocompleteComponent,
        { provide: MetadataValueDataService, useValue: mockMetadataValueService },
        { provide: VocabularyService, useValue: vocabularyServiceStub },
        { provide: DynamicFormLayoutService, useValue: mockDynamicFormLayoutService },
        { provide: DynamicFormValidationService, useValue: mockDynamicFormValidationService },
        { provide: LookupRelationService, useValue: mockLookupRelationService },
        { provide: TranslateService, useValue: mockTranslateService },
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
      html = `
      <ds-dynamic-sponsor-autocomplete [bindId]="bindId"
                      [group]="group"
                      [model]="model"
                      (blur)="onBlur($event)"
                      (change)="onValueChange($event)"
                      (focus)="onFocus($event)"></ds-dynamic-sponsor-autocomplete>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });
    afterEach(() => {
      testFixture.destroy();
    });
    it('should create DsDynamicSponsorAutocompleteComponent',
      inject([DsDynamicSponsorAutocompleteComponent], (app: DsDynamicSponsorAutocompleteComponent) => {

        expect(app).toBeDefined();
      }));

    describe('when vocabularyOptions are set', () => {
      beforeEach(() => {

        autFixture = TestBed.createComponent(DsDynamicSponsorAutocompleteComponent);
        autComp = autFixture.componentInstance; // FormComponent test instance
        autComp.group = AUT_TEST_GROUP;
        autComp.model = new DsDynamicSponsorAutocompleteModel(AUT_TEST_MODEL_CONFIG);
        autFixture.detectChanges();
      });

      afterEach(() => {
        autFixture.destroy();
        autComp = null;
      });

      it('should store the funding type of a picked EU project, not its label', () => {
        const project = Object.assign(new ExternalSourceEntry(), {
          id: 'info:eu-repo/grantAgreement/EC/H2020/825460',
          value: 'Test project',
          metadata: { 'project.funder.name': [{ value: 'European Commission' }] },
        });

        expect(autComp.composeSponsorInput(project)).toBe(
          'autocomplete_in_complex_input;euFunds;EC/H2020/825460;European Commission;Test project;info:eu-repo/grantAgreement/EC/H2020/825460');
      });

      it('should keep the whole picked project when the user leaves the field', () => {
        const project = Object.assign(new ExternalSourceEntry(), {
          id: 'info:eu-repo/grantAgreement/EC/H2020/825460',
          value: 'Test project',
          metadata: { 'project.funder.name': [{ value: 'European Commission' }] },
        });
        autComp.onSelectItem({ item: project } as any);
        autComp.currentValue = project;
        spyOn(autComp.change, 'emit');

        autComp.onBlur(new Event('blur'));

        expect(autComp.change.emit).not.toHaveBeenCalled();
        expect(autComp.model.value as any).toBe(autComp.composeSponsorInput(project));
      });

      it('should init component properly', () => {
        expect(autComp.model.value).toEqual([]);
      });

      it('should empty the text when the model is cleared', () => {
        autComp.currentValue = '12345';

        autComp.model.value = '';

        expect(autComp.currentValue).toEqual('');
      });

      it('should search eu when 3+ characters is typed', fakeAsync(() => {
        spyOn((autComp as any).metadataValueService, 'findByMetadataNameAndByValue').and.callThrough();
        spyOn((autComp as DsDynamicSponsorAutocompleteComponent), 'isEUSponsor')
          .and.returnValue(true);
        spyOn((autComp as any).lookupRelationService, 'getExternalResults');

        autComp.search(of('test')).subscribe(() => {
          expect((autComp as any).lookupRelationService.getExternalResults).toHaveBeenCalled();
          expect((autComp as any).metadataValueService.findByMetadataNameAndByValue).not.toHaveBeenCalled();
        });

        autFixture.detectChanges();
        flush();
      }));

      it('should search non eu when 3+ characters is typed', fakeAsync(() => {
        spyOn((autComp as any).metadataValueService, 'findByMetadataNameAndByValue').and.callThrough();
        spyOn((autComp as DsDynamicSponsorAutocompleteComponent), 'isEUSponsor')
          .and.returnValue(false);
        spyOn((autComp as any).lookupRelationService, 'getExternalResults');

        autComp.search(of('test')).subscribe(() => {
          expect((autComp as any).lookupRelationService.getExternalResults).not.toHaveBeenCalled();
          expect((autComp as any).metadataValueService.findByMetadataNameAndByValue).toHaveBeenCalled();
        });

        autFixture.detectChanges();
        flush();
      }));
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
  model = new DsDynamicSponsorAutocompleteModel(AUT_TEST_MODEL_CONFIG);
  showErrorMessages = false;
}
