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

  it('should clear every part that a shorter value does not have', () => {
    model.value = 'nationalFunds;code;funder';
    model.value = 'ownFunds';

    expect(model.group.map((input: DsDynamicInputModel) => (input.value as any)?.value)).toEqual(['ownFunds', undefined, undefined]);
  });

  it('should ignore parts that have no input', () => {
    model.value = 'nationalFunds;code;funder;project;rest';

    expect(model.group.map((input: DsDynamicInputModel) => (input.value as any).value)).toEqual(['nationalFunds', 'code', 'funder']);
  });

  it('should show the EU identifier of a sponsor only for EU funding', () => {
    const inputs = [0, 1, 2, 3, 4].map((index: number) => new DsDynamicInputModel({ ...config, id: 'sponsor' + index }));
    const sponsor = new DynamicComplexModel({ ...config, id: 'sponsor', separator: ';', required: false, group: inputs } as any);
    sponsor.name = 'local.sponsor';

    sponsor.value = 'euFunds;1;EC;Project;info:eu-repo/grantAgreement/EC/H2020/1';
    expect(inputs[4].hidden).toBeFalse();

    sponsor.value = 'nationalFunds;2;Funder;Other project';
    expect(inputs[4].hidden).toBeTrue();
  });
});
