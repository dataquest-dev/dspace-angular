import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';

import { HardRedirectService } from '../../core/services/hard-redirect.service';
import { ClarinBitstreamTokenExpiredComponent } from './clarin-bitstream-token-expired.component';

describe('ClarinBitstreamTokenExpiredComponent', () => {
  let component: ClarinBitstreamTokenExpiredComponent;
  let fixture: ComponentFixture<ClarinBitstreamTokenExpiredComponent>;
  let hardRedirectService: jasmine.SpyObj<HardRedirectService>;

  beforeEach(async () => {
    hardRedirectService = jasmine.createSpyObj('hardRedirectService', {
      redirect: undefined,
      getCurrentRoute: '/repository/bitstreams/bitstream-uuid/download?dtoken=expired',
    });

    await TestBed.configureTestingModule({
      imports: [
        ClarinBitstreamTokenExpiredComponent,
        TranslateModule.forRoot(),
      ],
      providers: [
        { provide: HardRedirectService, useValue: hardRedirectService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClarinBitstreamTokenExpiredComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not redirect before the delay elapses', fakeAsync(() => {
    fixture.detectChanges();

    tick(4999);
    expect(hardRedirectService.redirect).not.toHaveBeenCalled();

    tick(1);
  }));

  it('should open the same page without the token after the delay', fakeAsync(() => {
    fixture.detectChanges();

    tick(5000);
    expect(hardRedirectService.redirect).toHaveBeenCalledWith('/repository/bitstreams/bitstream-uuid/download');
  }));

  it('should go back to the download of all files', fakeAsync(() => {
    hardRedirectService.getCurrentRoute.and.returnValue('/repository/items/item-uuid/download/zip?dtoken=expired');
    fixture.detectChanges();

    tick(5000);
    expect(hardRedirectService.redirect).toHaveBeenCalledWith('/repository/items/item-uuid/download/zip');
  }));

  it('should keep the request-a-copy access token in the redirect', fakeAsync(() => {
    component.accessToken = 'a+b';
    fixture.detectChanges();

    tick(5000);
    expect(hardRedirectService.redirect).toHaveBeenCalledWith('/repository/bitstreams/bitstream-uuid/download?accessToken=a%2Bb');
  }));

  it('should not redirect a user who has left the page', fakeAsync(() => {
    fixture.detectChanges();
    fixture.destroy();

    tick(5000);
    expect(hardRedirectService.redirect).not.toHaveBeenCalled();
  }));

  it('should leave the redirect to the browser, so the message is shown first', fakeAsync(() => {
    (component as any).platformId = 'server';
    fixture.detectChanges();

    tick(5000);
    expect(hardRedirectService.redirect).not.toHaveBeenCalled();
  }));
});
