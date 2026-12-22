import {
  DynamicFormControlLayout,
  serializable,
} from '@ng-dynamic-forms/core';
import { Subject } from 'rxjs';

import { MetadataValue } from '../../../../../core/shared/metadata.models';
import {
  hasNoValue,
  isNotEmpty,
} from '../../../../empty.util';
import { FormFieldMetadataValueObject } from '../../models/form-field-metadata-value.model';
import { RelationshipOptions } from '../../models/relationship-options.model';
import {
  DynamicConcatModel,
  DynamicConcatModelConfig,
} from './ds-dynamic-concat.model';
import { DsDynamicInputModel } from './ds-dynamic-input.model';

export const CLARIN_NAME_GROUP_SUFFIX = '_CLARIN_NAME_GROUP';
export const CLARIN_NAME_FIRST_INPUT_SUFFIX = '_CLARIN_NAME_FIRST_INPUT';
export const CLARIN_NAME_SECOND_INPUT_SUFFIX = '_CLARIN_NAME_SECOND_INPUT';
export const AUTHOR_METADATA_FIELD_NAME = 'dc.contributor.author';

/**
 * Configuration for the DynamicClarinNameModel.
 */
export type DsDynamicClarinNameModelConfig = DynamicConcatModelConfig;

/**
 * The model which is used for the `author` input field in the submission creating process.
 */
export class DynamicClarinNameModel extends DynamicConcatModel {

  @serializable() hasLanguages = false;
  @serializable() relationship?: RelationshipOptions;
  @serializable() repeatable?: boolean;
  @serializable() required?: boolean;
  @serializable() hint?: string;
  @serializable() metadataFields: string[];
  @serializable() submissionId: string;
  @serializable() hasSelectableMetadata: boolean;
  @serializable() metadataValue: MetadataValue;

  isCustomGroup = true;
  valueUpdates: Subject<string>;

  constructor(config: DynamicConcatModelConfig, layout?: DynamicFormControlLayout) {

    super(config, layout);
    this.separator = ',';
    this.relationship = config.relationship;
    this.repeatable = config.repeatable;
    this.required = config.required;
    this.hint = config.hint;
    this.metadataFields = config.metadataFields;
    this.submissionId = config.submissionId;
    this.hasSelectableMetadata = config.hasSelectableMetadata;
    this.metadataValue = config.metadataValue;
    this.valueUpdates = new Subject<string>();
    this.valueUpdates.subscribe((value: string) => this.value = value);
  }

  get value() {
    const [firstValue, secondValue] = this.group.map((inputModel: DsDynamicInputModel) =>
      (typeof inputModel.value === 'string') ?
        Object.assign(new FormFieldMetadataValueObject(), { value: inputModel.value, display: inputModel.value }) :
        (inputModel.value as any));
    if (isNotEmpty(firstValue) && isNotEmpty(firstValue.value) && isNotEmpty(secondValue) && isNotEmpty(secondValue.value)) {
      return Object.assign(new FormFieldMetadataValueObject(), firstValue, { value: `${firstValue.value}${this.separator} ${secondValue.value}` });
    } else if (isNotEmpty(firstValue) && isNotEmpty(firstValue.value)) {
      return Object.assign(new FormFieldMetadataValueObject(), firstValue);
    } else if (isNotEmpty(secondValue) && isNotEmpty(secondValue.value)) {
      return Object.assign(new FormFieldMetadataValueObject(), secondValue);
    } else {
      return null;
    }
  }

  set value(value: string | FormFieldMetadataValueObject) {
    let tempValue: string;

    if (typeof value === 'string') {
      tempValue = value;
    } else {
      tempValue = value.value;
    }
    if (hasNoValue(tempValue)) {
      tempValue = '';
    }
    // Only the last comma separates the first name, so a last name with a suffix stays whole, e.g. `Smith, Jr., John`
    const lastSeparator = tempValue.lastIndexOf(this.separator);
    const parts = lastSeparator < 0 ? [tempValue] : [tempValue.slice(0, lastSeparator), tempValue.slice(lastSeparator + 1)];
    const values: any[] = [...parts.map((part) => part.trim()), null].map((v) =>
      Object.assign(new FormFieldMetadataValueObject(), value, { display: v, value: v }));

    if (values[0].value) {
      (this.get(0) as DsDynamicInputModel).value = values[0];
    } else {
      (this.get(0) as DsDynamicInputModel).value = undefined;
    }
    if (values[1].value) {
      (this.get(1) as DsDynamicInputModel).value = values[1];
    } else {
      (this.get(1) as DsDynamicInputModel).value = undefined;
    }
  }
}
