import { of } from 'rxjs';

import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { MetadataBitstreamDataService } from './metadata-bitstream-data.service';

describe('MetadataBitstreamDataService', () => {
  it('always asks the server for the preview of an HTML file', (done) => {
    const service = new MetadataBitstreamDataService(null, null, null, new HALEndpointServiceStub('rest') as any, null);
    const findByHref = spyOn(service, 'findByHref').and.returnValue(of(null));

    service.findHtmlPreview('file-uuid');

    const [href$, useCachedVersion] = findByHref.calls.mostRecent().args;
    expect(useCachedVersion).toBeFalse();
    (href$ as any).subscribe((href: string) => {
      expect(href).toEqual('rest/metadatabitstreams/search/htmlPreview?uuid=file-uuid');
      done();
    });
  });
});
