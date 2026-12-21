import { DynamicComplexModel } from './ds-dynamic-complex.model';
import { DsDynamicInputModel } from './ds-dynamic-input.model';

describe('DynamicComplexModel', () => {
  const config = { metadataFields: [], repeatable: false, submissionId: '1234', hasSelectableMetadata: false };
  let model: DynamicComplexModel;

  beforeEach(() => {
    model = new DynamicComplexModel({
      ...config,
      id: 'local_sponsor_COMPLEX_GROUP',
      label: 'Funding',
      separator: ';',
      required: false,
      relationshipConfig: undefined,
      group: [0, 1, 2].map((index: number) => new DsDynamicInputModel({ ...config, id: 'input' + index })),
    } as any);
  });

  it('should show every part of the value, also a long one', () => {
    const longCode = 'FCT/' + 'a'.repeat(300);

    model.value = `nationalFunds;${longCode};AT funder`;

    expect(model.group.map((input: DsDynamicInputModel) => (input.value as any).value))
      .toEqual(['nationalFunds', longCode, 'AT funder']);
  });
});
