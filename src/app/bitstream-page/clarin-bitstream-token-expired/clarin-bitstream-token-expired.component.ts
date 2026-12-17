import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  Inject,
  Input,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';

import {
  APP_CONFIG,
  AppConfig,
} from '../../../config/app-config.interface';
import { getBitstreamDownloadRoute } from '../../app-routing-paths';
import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { isNotEmpty } from '../../shared/empty.util';

/**
 * This component shows error that the download token is expired and redirect the user to the Item View page
 * after 5 seconds.
 */
@Component({
  imports: [
    TranslateModule,
  ],
  selector: 'ds-clarin-bitstream-token-expired',
  templateUrl: './clarin-bitstream-token-expired.component.html',
  styleUrls: ['./clarin-bitstream-token-expired.component.scss'],
})
export class ClarinBitstreamTokenExpiredComponent implements OnInit {

  @Input()
  bitstream$: Observable<Bitstream>;

  /**
   * The request-a-copy access token of the download page, kept for the next try.
   */
  @Input()
  accessToken: string;

  constructor(
    private hardRedirectService: HardRedirectService,
    @Inject(APP_CONFIG) private appConfig: AppConfig,
    @Inject(PLATFORM_ID) private platformId: any,
  ) { }

  ngOnInit(): void {
    // on the server the redirect would replace the page before anyone reads the message
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    setTimeout(() => {
      this.bitstream$.pipe(take(1))
        .subscribe(bitstream => {
          let bitstreamDownloadPath = this.appConfig.ui.nameSpace.replace(/\/$/, '') + getBitstreamDownloadRoute(bitstream);
          if (isNotEmpty(this.accessToken)) {
            bitstreamDownloadPath += '?accessToken=' + encodeURIComponent(this.accessToken);
          }
          this.hardRedirectService.redirect(bitstreamDownloadPath);
        });
    },
    5000);
  }
}
