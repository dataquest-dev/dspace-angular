import { UrlTree } from '@angular/router';
import {
  BehaviorSubject,
  of as observableOf,
} from 'rxjs';

import { IdentifierType } from '../core/data/request.models';
import { LookupGuard } from './lookup-guard';

describe('LookupGuard', () => {
  let dsoService: any;
  let authService: any;
  let router: any;
  let serverResponseService: any;
  let guard: any;

  const loginUrlTree = new UrlTree();
  const forbiddenUrlTree = new UrlTree();

  beforeEach(() => {
    dsoService = {
      findByIdAndIDType: jasmine.createSpy('findByIdAndIDType').and.returnValue(observableOf({ hasFailed: false,
        hasSucceeded: true })),
    };
    authService = {
      isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(new BehaviorSubject(false)),
      setRedirectUrl: jasmine.createSpy('setRedirectUrl'),
    };
    router = {
      parseUrl: jasmine.createSpy('parseUrl').and.callFake((url: string) => url === 'login' ? loginUrlTree : forbiddenUrlTree),
    };
    serverResponseService = {
      setStatus: jasmine.createSpy('setStatus'),
    };
    guard = new LookupGuard(dsoService, authService, router, serverResponseService);
  });

  it('should call findByIdAndIDType with handle params', () => {
    const scopedRoute = {
      params: {
        id: '1234',
        idType: '123456789',
      },
    };
    guard.canActivate(scopedRoute as any, undefined);
    expect(dsoService.findByIdAndIDType).toHaveBeenCalledWith('hdl:123456789/1234', IdentifierType.HANDLE);
  });

  it('should call findByIdAndIDType with handle params', () => {
    const scopedRoute = {
      params: {
        id: '123456789%2F1234',
        idType: 'handle',
      },
    };
    guard.canActivate(scopedRoute as any, undefined);
    expect(dsoService.findByIdAndIDType).toHaveBeenCalledWith('hdl:123456789%2F1234', IdentifierType.HANDLE);
  });

  it('should call findByIdAndIDType with UUID params', () => {
    const scopedRoute = {
      params: {
        id: '34cfed7c-f597-49ef-9cbe-ea351f0023c2',
        idType: 'uuid',
      },
    };
    guard.canActivate(scopedRoute as any, undefined);
    expect(dsoService.findByIdAndIDType).toHaveBeenCalledWith('34cfed7c-f597-49ef-9cbe-ea351f0023c2', IdentifierType.UUID);
  });

  const restrictedRoute = { params: { id: '34cfed7c-f597-49ef-9cbe-ea351f0023c2', idType: 'uuid' } };
  const restrictedState = { url: '/handle/123456789/1' };

  describe('when the lookup fails with 401 and the user is not authenticated', () => {
    beforeEach(() => {
      dsoService.findByIdAndIDType.and.returnValue(observableOf({ hasFailed: true, statusCode: 401 }));
      authService.isAuthenticated.and.returnValue(new BehaviorSubject(false));
    });

    it('sets the 401 status, stores the redirect url and returns the login UrlTree', (done) => {
      guard.canActivate(restrictedRoute as any, restrictedState as any).subscribe((result) => {
        expect(serverResponseService.setStatus).toHaveBeenCalledWith(401);
        expect(authService.setRedirectUrl).toHaveBeenCalledWith(restrictedState.url);
        expect(router.parseUrl).toHaveBeenCalledWith('login');
        expect(result).toBe(loginUrlTree);
        done();
      });
    });
  });

  describe('when the lookup fails with 403 and the user is authenticated', () => {
    beforeEach(() => {
      dsoService.findByIdAndIDType.and.returnValue(observableOf({ hasFailed: true, statusCode: 403 }));
      authService.isAuthenticated.and.returnValue(new BehaviorSubject(true));
    });

    it('sets the 403 status and returns the forbidden UrlTree', (done) => {
      guard.canActivate(restrictedRoute as any, restrictedState as any).subscribe((result) => {
        expect(serverResponseService.setStatus).toHaveBeenCalledWith(403);
        expect(authService.setRedirectUrl).not.toHaveBeenCalled();
        expect(result).toBe(forbiddenUrlTree);
        done();
      });
    });
  });

  describe('when the lookup fails with a non-auth error', () => {
    beforeEach(() => {
      dsoService.findByIdAndIDType.and.returnValue(observableOf({ hasFailed: true, statusCode: 404 }));
    });

    it('activates the route so the not-found component renders', (done) => {
      guard.canActivate(restrictedRoute as any, restrictedState as any).subscribe((result) => {
        expect(serverResponseService.setStatus).not.toHaveBeenCalled();
        expect(result).toBe(true);
        done();
      });
    });
  });

});
