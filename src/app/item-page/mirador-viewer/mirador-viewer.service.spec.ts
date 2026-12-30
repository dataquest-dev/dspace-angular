import { firstValueFrom } from 'rxjs';

import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { BundleDataService } from '../../core/data/bundle-data.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { BitstreamFormat } from '../../core/shared/bitstream-format.model';
import { Bundle } from '../../core/shared/bundle.model';
import { Item } from '../../core/shared/item.model';
import { createSuccessfulRemoteDataObject$ } from '../../shared/remote-data.utils';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { MiradorViewerService } from './mirador-viewer.service';

describe('MiradorViewerService', () => {
  const bitstreamWith = (mimetype: string) => Object.assign(new Bitstream(), {
    format: createSuccessfulRemoteDataObject$(Object.assign(new BitstreamFormat(), { mimetype })),
  });

  it('should not count a file with a format without a MIME type as an image', async () => {
    const bundle = Object.assign(new Bundle(), { metadata: { 'dc.title': [{ value: 'ORIGINAL' }] } });
    const bundleDataService = jasmine.createSpyObj<BundleDataService>('bundleDataService', {
      findAllByItem: createSuccessfulRemoteDataObject$(createPaginatedList([bundle])),
    });
    const bitstreamDataService = jasmine.createSpyObj<BitstreamDataService>('bitstreamDataService', {
      findAllByItemAndBundleName: createSuccessfulRemoteDataObject$(createPaginatedList([
        bitstreamWith('image/jpeg'), bitstreamWith(null), bitstreamWith('image/png'),
      ])),
    });

    const count$ = new MiradorViewerService().getImageCount(new Item(), bitstreamDataService, bundleDataService);

    expect(await firstValueFrom(count$)).toBe(2);
  });
});
