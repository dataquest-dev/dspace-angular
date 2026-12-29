
import {
  Component,
  Input,
  OnInit,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';

import { ClarinLicenseLabelDataService } from '../../../../core/data/clarin/clarin-license-label-data.service';
import {
  CLARIN_LICENSE_CONFIRMATION,
  CLARIN_LICENSE_FORM_REQUIRED_OPTIONS,
} from '../../../../core/shared/clarin/clarin-license.resource-type';
import { ClarinLicenseLabel } from '../../../../core/shared/clarin/clarin-license-label.model';
import { getFirstCompletedRemoteData } from '../../../../core/shared/operators';
import { BtnDisabledDirective } from '../../../../shared/btn-disabled.directive';
import { ErrorComponent } from '../../../../shared/error/error.component';
import { CharToEndPipe } from '../../../../shared/utils/char-to-end.pipe';
import { ClarinLicenseCheckedPipe } from '../../../../shared/utils/clarin-license-checked.pipe';
import { ClarinLicenseLabelRadioValuePipe } from '../../../../shared/utils/clarin-license-label-radio-value.pipe';
import { ClarinLicenseRequiredInfoCheckedPipe } from '../../../../shared/utils/clarin-license-required-info-checked.pipe';
import { validateLicenseLabel } from './define-license-form-validator';

/**
 * The component for defining and editing the Clarin License
 */
@Component({

  imports: [
    BtnDisabledDirective,
    CharToEndPipe,
    ClarinLicenseCheckedPipe,
    ClarinLicenseLabelRadioValuePipe,
    ClarinLicenseRequiredInfoCheckedPipe,
    ErrorComponent,
    ReactiveFormsModule,
    TranslateModule,
  ],
  selector: 'ds-define-license-form',
  templateUrl: './define-license-form.component.html',
  styleUrls: ['./define-license-form.component.scss'],
})
export class DefineLicenseFormComponent implements OnInit {

  constructor(
    public activeModal: NgbActiveModal,
    private formBuilder: FormBuilder,
    private clarinLicenseLabelService: ClarinLicenseLabelDataService,
  ) {
  }

  /**
   * The i18n key of the modal title
   */
  @Input()
  titleKey = 'clarin-license.define-license-form.form-name';

  /**
   * The `name` of the Clarin License
   */
  @Input()
  name = '';

  /**
   * The `definition` of the Clarin License
   */
  @Input()
  definition = '';

  /**
   * The `confirmation` of the Clarin License. This value is converted to the number in the appropriate Serializer
   */
  @Input()
  confirmation = '';

  /**
   * Selected extended license labels
   */
  @Input()
  extendedClarinLicenseLabels = [];

  /**
   * Selected non extended clarin license label - could be selected only one clarin license label
   */
  @Input()
  clarinLicenseLabel: ClarinLicenseLabel = null;

  /**
   * Selected required info
   */
  @Input()
  requiredInfo = [];

  /**
   * The form with the Clarin License input fields
   */
  clarinLicenseForm: FormGroup = null;

  /**
   * The possible options for the `confirmation` input field
   */
  confirmationOptions: any[] = CLARIN_LICENSE_CONFIRMATION;

  /**
   * All non extended Clarin License Labels, admin could select only one Clarin License Label
   */
  clarinLicenseLabelOptions: ClarinLicenseLabel[] = [];

  /**
   * All extended Clarin License Labels, admin could select multiple Clarin License Labels
   */
  extendedClarinLicenseLabelOptions: ClarinLicenseLabel[] = [];

  /**
   * If the Clarin License Labels could not be loaded
   */
  labelsLoadFailed = false;

  /**
   * All user required info
   */
  requiredInfoOptions = CLARIN_LICENSE_FORM_REQUIRED_OPTIONS;

  ngOnInit(): void {
    this.createForm();
    // load clarin license labels
    this.loadAndAssignClarinLicenseLabels();
  }

  /**
   * Create the clarin license input fields form with init values which are passed from the clarin-license-table
   * @private
   */
  private createForm() {
    this.clarinLicenseForm = this.formBuilder.group({
      name: [this.name, Validators.required],
      definition: [this.definition, Validators.required],
      confirmation: this.confirmation,
      clarinLicenseLabel: [this.clarinLicenseLabel, validateLicenseLabel()],
      extendedClarinLicenseLabels: this.formBuilder.array(this.extendedClarinLicenseLabels ?? []),
      requiredInfo: this.formBuilder.array(this.requiredInfo ?? []),
    });
  }

  /**
   * Send form value to the clarin-license-table component where it will be processed
   */
  submitForm() {
    this.activeModal.close(this.clarinLicenseForm.value);
  }

  /**
   * Add or remove checkbox value from form array based on the checkbox selection
   * @param event
   * @param formName
   * @param checkBoxValue
   */
  changeCheckboxValue(event: any, formName: string, checkBoxValue) {
    // Change the controls, not the value. Angular creates the value from the controls again when an input is rendered.
    const form = this.clarinLicenseForm.controls[formName] as FormArray;

    if (event.target.checked) {
      form.push(this.formBuilder.control(checkBoxValue));
    } else {
      // Required Info needs to be checked by some other property, because id is glitching
      const index = form.value.findIndex(item =>
        item && (
          formName === 'requiredInfo'
            ? item.name === checkBoxValue.name
            : checkBoxValue.id === item.id),
      );

      if (index !== -1) {
        form.removeAt(index);
      }
    }
  }

  /**
   * Load all ClarinLicenseLabels and divide them based on the extended property.
   * @private
   */
  private loadAndAssignClarinLicenseLabels() {
    this.clarinLicenseLabelService.findAll({ elementsPerPage: 100 }, false)
      .pipe(getFirstCompletedRemoteData())
      .subscribe(labelsRD => {
        this.labelsLoadFailed = labelsRD.hasFailed;
        labelsRD.payload?.page.forEach(clarinLicenseLabel => {
          if (clarinLicenseLabel.extended) {
            this.extendedClarinLicenseLabelOptions.push(clarinLicenseLabel);
          } else {
            this.clarinLicenseLabelOptions.push(clarinLicenseLabel);
          }
        });
      });
  }
}
