import { FormFieldMetadataValueObject } from '../../models/form-field-metadata-value.model';
import { DynamicClarinNameModel } from './clarin-name.model';
import { DsDynamicInputModel } from './ds-dynamic-input.model';

describe('DynamicClarinNameModel', () => {
  const input = (id: string) => new DsDynamicInputModel({ id, metadataFields: [], repeatable: false, submissionId: '1', hasSelectableMetadata: false });
  let name: DynamicClarinNameModel;

  beforeEach(() => {
    name = new DynamicClarinNameModel({
      id: 'author', group: [input('last'), input('first')], separator: ',', repeatable: false, required: false,
      metadataFields: [], submissionId: '1', hasSelectableMetadata: false,
    });
  });

  it('should put a space after the comma', () => {
    (name.get(0) as DsDynamicInputModel).value = 'Tester';
    (name.get(1) as DsDynamicInputModel).value = 'Anna';

    expect((name.value as FormFieldMetadataValueObject).value).toBe('Tester, Anna');
  });

  it('should keep a name with a suffix whole', () => {
    name.value = 'Smith, Jr., John';

    expect(name.group.map((part: any) => part.value.value)).toEqual(['Smith, Jr.', 'John']);
    expect((name as any).value.value).toBe('Smith, Jr., John');
  });

  ['Tester, Anna', 'Tester,Anna'].forEach((stored) => {
    it(`should split the stored value "${stored}"`, () => {
      name.value = stored;

      expect(name.group.map((part: any) => part.value.value)).toEqual(['Tester', 'Anna']);
    });
  });
});
