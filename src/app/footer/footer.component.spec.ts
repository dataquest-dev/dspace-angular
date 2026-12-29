import {
  ComponentFixture,
  inject,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import {
  APP_CONFIG,
  AppConfig,
} from '../../config/app-config.interface';
import { OrejimeService } from '../shared/cookies/orejime.service';
import { FooterComponent } from './footer.component';

let comp: FooterComponent;
let fixture: ComponentFixture<FooterComponent>;
let appConfig: AppConfig;
let cookies: jasmine.SpyObj<OrejimeService>;

describe('Footer component', () => {
  beforeEach(waitForAsync(() => {
    appConfig = { info: { enableCookieConsentPopup: true } } as AppConfig;
    cookies = jasmine.createSpyObj('cookies', ['showSettings']);
    return TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        FooterComponent,
      ],
      providers: [
        FooterComponent,
        provideRouter([]),
        { provide: APP_CONFIG, useValue: appConfig },
        { provide: OrejimeService, useValue: cookies },
      ],
    });
  }));

  // synchronous beforeEach
  beforeEach(() => {
    fixture = TestBed.createComponent(FooterComponent);
    comp = fixture.componentInstance;
  });

  it('should create footer', inject([FooterComponent], (app: FooterComponent) => {
    // Perform test using fixture and service
    expect(app).toBeTruthy();
  }));

  it('should render the LINDAT/CLARIAH-CZ common footer', () => {
    fixture.detectChanges();
    const lindatFooter = fixture.nativeElement.querySelector('.lindat-common-footer');
    expect(lindatFooter).toBeTruthy();
  });

  it('should link to the accessibility settings', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#about-website a[href="/info/accessibility"]')).toBeTruthy();
  });

  it('should open the cookie settings', () => {
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.cookie-settings').click();
    expect(cookies.showSettings).toHaveBeenCalled();
  });

  it('should not offer the cookie settings when the cookie consent is turned off', () => {
    appConfig.info.enableCookieConsentPopup = false;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cookie-settings')).toBeNull();
  });
});
