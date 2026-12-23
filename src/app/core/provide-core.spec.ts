import { EpicHandle } from './epicHandle/models/epic-handle.model';
import { MetadataValue } from './metadata/metadata-value.model';
import { models } from './provide-core';
import { BitstreamChecksum } from './shared/bitstream-checksum.model';
import { AuthrnBitstream } from './shared/clarin/bitstream-authorization.model';
import { ClarinLicense } from './shared/clarin/clarin-license.model';
import { ClarinLicenseLabel } from './shared/clarin/clarin-license-label.model';
import { ClarinLicenseResourceMapping } from './shared/clarin/clarin-license-resource-mapping.model';
import { ClarinUserMetadata } from './shared/clarin/clarin-user-metadata.model';
import { ClarinUserRegistration } from './shared/clarin/clarin-user-registration.model';
import { ClarinVerificationToken } from './shared/clarin/clarin-verification-token.model';
import { ClruaModel } from './shared/clarin/clrua.model';
import { MatomoReportSubscription } from './shared/clarin/matomo-report-subscription.model';

describe('models', () => {
  // A model missing here is not registered at start, so an embedded object of its type is dropped
  [
    AuthrnBitstream,
    BitstreamChecksum,
    ClarinLicense,
    ClarinLicenseLabel,
    ClarinLicenseResourceMapping,
    ClarinUserMetadata,
    ClarinUserRegistration,
    ClarinVerificationToken,
    ClruaModel,
    EpicHandle,
    MatomoReportSubscription,
    MetadataValue,
  ].forEach((model) => {
    it(`should have ${model.name}`, () => {
      expect(models).toContain(model as any);
    });
  });
});
