import { ClarinLicenseDataService } from './data/clarin/clarin-license-data.service';
import { ClarinLicenseResourceMappingService } from './data/clarin/clarin-license-resource-mapping-data.service';
import { ClarinUserMetadataDataService } from './data/clarin/clarin-user-metadata.service';
import { ClarinUserRegistrationDataService } from './data/clarin/clarin-user-registration.service';
import { LAZY_DATA_SERVICES } from './data-services-map';
import { CLARIN_LICENSE } from './shared/clarin/clarin-license.resource-type';
import { CLARIN_LICENSE_RESOURCE_MAPPING } from './shared/clarin/clarin-license-resource-mapping.resource-type';
import { CLARIN_USER_METADATA } from './shared/clarin/clarin-user-metadata.resource-type';
import { CLARIN_USER_REGISTRATION } from './shared/clarin/clarin-user-registration.resource-type';

describe('LAZY_DATA_SERVICES', () => {
  // The resource types the CLARIN models point to with @link()
  [
    { type: CLARIN_LICENSE, service: ClarinLicenseDataService },
    { type: CLARIN_LICENSE_RESOURCE_MAPPING, service: ClarinLicenseResourceMappingService },
    { type: CLARIN_USER_METADATA, service: ClarinUserMetadataDataService },
    { type: CLARIN_USER_REGISTRATION, service: ClarinUserRegistrationDataService },
  ].forEach(({ type, service }) => {
    it(`should have the data service of ${type.value}`, async () => {
      expect(await LAZY_DATA_SERVICES.get(type.value)?.()).toBe(service as any);
    });
  });
});
