import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';

import { ClarinNavbarTopComponent } from '../../../../app/clarin-navbar-top/clarin-navbar-top.component';
import { HostWindowService } from '../../../../app/shared/host-window.service';
import { ImpersonateNavbarComponent } from '../../../../app/shared/impersonate-navbar/impersonate-navbar.component';
import { MenuService } from '../../../../app/shared/menu/menu.service';
import { HostWindowServiceStub } from '../../../../app/shared/testing/host-window-service.stub';
import { MenuServiceStub } from '../../../../app/shared/testing/menu-service.stub';
import { HeaderComponent } from './header.component';

describe('LINDAT HeaderComponent', () => {
  it('should lead from the logo to the portal, not to the repository', () => {
    const menuService = new MenuServiceStub();
    spyOn(menuService, 'getMenuTopSections').and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [HeaderComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: HostWindowService, useValue: new HostWindowServiceStub(0) },
        { provide: MenuService, useValue: menuService },
      ],
    }).overrideComponent(HeaderComponent, {
      remove: { imports: [ClarinNavbarTopComponent, ImpersonateNavbarComponent] },
      add: { schemas: [NO_ERRORS_SCHEMA] },
    });
    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();

    const logo: HTMLAnchorElement = fixture.nativeElement.querySelector('a.lindat-navbar-brand');
    expect(logo.getAttribute('href')).toBe('/');
    // a router link would add the path of the repository
    expect(logo.hasAttribute('routerLink')).toBeFalse();
  });
});
