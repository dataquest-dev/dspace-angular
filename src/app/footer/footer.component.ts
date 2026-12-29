import {
  Component,
  Inject,
  OnInit,
  Optional,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import {
  APP_CONFIG,
  AppConfig,
} from '../../config/app-config.interface';
import { OrejimeService } from '../shared/cookies/orejime.service';

/**
 * The footer customized for CLARIN-DSpace (LINDAT/CLARIAH-CZ common footer).
 * Everything except the cookie settings is static.
 */
@Component({
  selector: 'ds-base-footer',
  styleUrls: ['footer.component.scss'],
  templateUrl: 'footer.component.html',
  imports: [
    RouterLink,
    TranslateModule,
  ],
})
export class FooterComponent implements OnInit {
  dateObj: number = Date.now();
  showCookieSettings = false;

  constructor(
    @Optional() public cookies: OrejimeService,
    @Inject(APP_CONFIG) protected appConfig: AppConfig,
  ) {
  }

  ngOnInit(): void {
    this.showCookieSettings = this.appConfig.info.enableCookieConsentPopup;
  }

  openCookieSettings(): void {
    this.cookies?.showSettings();
  }
}
