import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { isNotEmpty } from '../../shared/empty.util';

/**
 * This component shows error that the download token is expired and opens the same page without the token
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
export class ClarinBitstreamTokenExpiredComponent implements OnInit, OnDestroy {

  /**
   * The request-a-copy access token of the download page, kept for the next try.
   */
  @Input()
  accessToken: string;

  private redirectTimer: ReturnType<typeof setTimeout>;

  constructor(
    private hardRedirectService: HardRedirectService,
    @Inject(PLATFORM_ID) private platformId: any,
  ) { }

  ngOnInit(): void {
    // on the server the redirect would replace the page before anyone reads the message
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.redirectTimer = setTimeout(() => {
      let downloadPath = this.hardRedirectService.getCurrentRoute().split('?')[0];
      if (isNotEmpty(this.accessToken)) {
        downloadPath += '?accessToken=' + encodeURIComponent(this.accessToken);
      }
      this.hardRedirectService.redirect(downloadPath);
    }, 5000);
  }

  ngOnDestroy(): void {
    clearTimeout(this.redirectTimer);
  }
}
