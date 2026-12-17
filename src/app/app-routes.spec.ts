import { Route } from '@angular/router';

import { APP_ROUTES } from './app-routes';
import {
  ERROR_PAGE,
  INTERNAL_SERVER_ERROR,
  REGISTER_PATH,
} from './app-routing-paths';
import { authBlockingGuard } from './core/auth/auth-blocking.guard';
import { notAuthenticatedGuard } from './core/auth/not-authenticated.guard';

describe('APP_ROUTES', () => {
  const childRoute = (path: string): Route => APP_ROUTES
    .find((route: Route) => route.path === '')
    .children.find((route: Route) => route.path === path);

  it('should let a logged-in user open the login page to see the already logged in panel', () => {
    const login: Route = childRoute('login');
    expect(login).toBeTruthy();
    expect(login.canActivate ?? []).not.toContain(notAuthenticatedGuard);
  });

  it('should keep the register page for anonymous users only', () => {
    expect(childRoute(REGISTER_PATH).canActivate).toContain(notAuthenticatedGuard);
  });

  it('should wait for the authentication on the error pages, or the browser app does not start there', () => {
    [INTERNAL_SERVER_ERROR, ERROR_PAGE].forEach((path: string) => {
      const errorRoute: Route = APP_ROUTES.find((route: Route) => route.path === path);
      expect(errorRoute.canActivate).withContext(path).toContain(authBlockingGuard);
    });
  });
});
