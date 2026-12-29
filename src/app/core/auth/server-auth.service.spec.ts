import { of } from 'rxjs';

import { AppConfig } from '../../../config/app-config.interface';
import { createFailedRemoteDataObject$ } from '../../shared/remote-data.utils';
import { redirectOn4xx } from '../shared/authorized.operators';
import { ServerAuthService } from './server-auth.service';

describe('ServerAuthService', () => {
  let response: { redirect: jasmine.Spy, statusCode: number };

  const createService = (nameSpace: string): ServerAuthService => {
    response = { redirect: jasmine.createSpy('redirect'), statusCode: 200 };
    const appConfig = { ui: { nameSpace } } as AppConfig;
    // On the server there is no browser location, so the expired-session redirect is a 302.
    const nativeWindowRef = { nativeWindow: {} } as any;
    return new ServerAuthService({}, response, nativeWindowRef, null, null, null, null, null, of({}) as any, null, null, null, null, appConfig);
  };

  it('should send an expired session to the login page under the UI namespace', () => {
    createService('/repository').redirectToLoginWhenTokenExpired();

    expect(response.redirect).toHaveBeenCalledWith(302, '/repository/login?expired=true');
  });

  it('should send an expired session to /login when the UI runs at the root', () => {
    createService('/').redirectToLoginWhenTokenExpired();

    expect(response.redirect).toHaveBeenCalledWith(302, '/login?expired=true');
  });

  [401, 403].forEach((statusCode) => {
    it(`should answer with 401 when the login page is shown instead of an object which returns ${statusCode}`, () => {
      const service = createService('/repository');
      spyOn(service, 'isAuthenticated').and.returnValue(of(false));
      spyOn(service, 'setRedirectUrl');
      const router = jasmine.createSpyObj('router', ['navigateByUrl', 'currentNavigation']);

      createFailedRemoteDataObject$('Unauthorized', statusCode).pipe(redirectOn4xx(router, service)).subscribe();

      expect(router.navigateByUrl).toHaveBeenCalledWith('login');
      expect(response.statusCode).toBe(401);
    });
  });
});
