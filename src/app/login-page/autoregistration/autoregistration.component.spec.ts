import { Subject } from 'rxjs';

import { AuthenticatedAction } from '../../core/auth/auth.actions';
import { AuthTokenInfo } from '../../core/auth/models/auth-token-info.model';
import { ClarinVerificationToken } from '../../core/shared/clarin/clarin-verification-token.model';
import { NotificationOptions } from '../../shared/notifications/models/notification-options.model';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { AutoregistrationComponent } from './autoregistration.component';

describe('AutoregistrationComponent', () => {
  let component: AutoregistrationComponent;
  let notificationsService;
  let rdbService;
  let router;
  let store;
  let hardRedirectService;
  let translateService;
  let verificationTokenService;

  const expectLoginPage = (messageKey: string) => {
    expect(notificationsService.info).toHaveBeenCalledWith(messageKey, null, new NotificationOptions(-1));
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { replaceUrl: true });
  };

  beforeEach(() => {
    notificationsService = jasmine.createSpyObj('NotificationsService', ['error', 'info']);
    rdbService = jasmine.createSpyObj('RemoteDataBuildService', { buildFromRequestUUID: createFailedRemoteDataObject$('Not found', 404) });
    router = jasmine.createSpyObj('Router', ['navigate']);
    translateService = jasmine.createSpyObj('TranslateService', ['instant']);
    translateService.instant.and.callFake((key: string) => key);
    verificationTokenService = jasmine.createSpyObj('ClarinVerificationTokenDataService', { searchBy: undefined, delete: createSuccessfulRemoteDataObject$({}) });
    store = jasmine.createSpyObj('Store', ['dispatch']);
    hardRedirectService = jasmine.createSpyObj('HardRedirectService', ['redirect']);
    component = new AutoregistrationComponent(
      null,
      jasmine.createSpyObj('RequestService', { generateRequestId: 'request-id', send: undefined }),
      jasmine.createSpyObj('HALEndpointService', { getRootHref: 'https://rest.api' }),
      rdbService,
      notificationsService,
      translateService,
      null,
      verificationTokenService,
      store,
      hardRedirectService,
      router,
    );
    component.verificationToken$.next(Object.assign(new ClarinVerificationToken(), { id: '1' }));
  });

  it('should open the login page when the link is not valid or was already used', () => {
    component.autologin();

    expectLoginPage('clarin.autoregistration.token.not.valid.message');
  });

  it('should show an error when the registration fails on the server', () => {
    rdbService.buildFromRequestUUID.and.returnValue(createFailedRemoteDataObject$('Server error', 500));

    component.autologin();

    expect(notificationsService.error).toHaveBeenCalledWith('clarin.autoregistration.error.message');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should sign the user in with the token from the server', () => {
    const token = `header.${btoa(JSON.stringify({ exp: 4102444800 }))}.signature`;
    rdbService.buildFromRequestUUID.and.returnValues(createSuccessfulRemoteDataObject$({}), createSuccessfulRemoteDataObject$(token));

    component.autologin();

    expect(store.dispatch).toHaveBeenCalledWith(new AuthenticatedAction(new AuthTokenInfo(token)));
    expect(hardRedirectService.redirect).toHaveBeenCalledWith('/home');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  [
    { title: 'the server answers with a web page', response: createSuccessfulRemoteDataObject$('<!doctype html><html></html>') },
    { title: 'the server refuses the login', response: createFailedRemoteDataObject$('Unauthorized', 401) },
  ].forEach(({ title, response }) => {
    it(`should send the registered user to the login page when ${title}`, () => {
      rdbService.buildFromRequestUUID.and.returnValues(createSuccessfulRemoteDataObject$({}), response);

      component.autologin();

      expect(store.dispatch).not.toHaveBeenCalled();
      expect(hardRedirectService.redirect).not.toHaveBeenCalled();
      expectLoginPage('clarin.autologin.error.message');
    });
  });

  describe('when the e-mail belongs to another account', () => {
    beforeEach(() => {
      rdbService.buildFromRequestUUID.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
    });

    it('should open the duplicate user page after the e-mail is loaded', () => {
      const tokenRD$ = new Subject();
      verificationTokenService.searchBy.and.returnValue(tokenRD$);

      component.autologin();
      expect(router.navigate).not.toHaveBeenCalled();

      const token = Object.assign(new ClarinVerificationToken(), { email: 'user@example.org' });
      tokenRD$.next(createSuccessfulRemoteDataObject(createPaginatedList([token])));

      expect(router.navigate).toHaveBeenCalledWith(['/login/duplicate-user'], {
        queryParams: { email: 'user@example.org' },
        replaceUrl: true,
      });
      expect(notificationsService.error).not.toHaveBeenCalled();
    });

    it('should open the duplicate user page also when the e-mail cannot be loaded', () => {
      verificationTokenService.searchBy.and.returnValue(createFailedRemoteDataObject$('Server error', 500));

      component.autologin();

      expect(router.navigate).toHaveBeenCalledWith(['/login/duplicate-user'], {
        queryParams: { email: undefined },
        replaceUrl: true,
      });
    });
  });
});
