import { Subject } from 'rxjs';

import { ClarinVerificationToken } from '../../core/shared/clarin/clarin-verification-token.model';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
} from '../../shared/remote-data.utils';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { AutoregistrationComponent } from './autoregistration.component';

describe('AutoregistrationComponent', () => {
  let component: AutoregistrationComponent;
  let notificationsService;
  let rdbService;
  let router;
  let verificationTokenService;

  beforeEach(() => {
    notificationsService = jasmine.createSpyObj('NotificationsService', ['error']);
    rdbService = jasmine.createSpyObj('RemoteDataBuildService', { buildFromRequestUUID: createFailedRemoteDataObject$('Not found', 404) });
    router = jasmine.createSpyObj('Router', ['navigate']);
    verificationTokenService = jasmine.createSpyObj('ClarinVerificationTokenDataService', ['searchBy']);
    component = new AutoregistrationComponent(
      null,
      jasmine.createSpyObj('RequestService', { generateRequestId: 'request-id', send: undefined }),
      jasmine.createSpyObj('HALEndpointService', { getRootHref: 'https://rest.api' }),
      rdbService,
      notificationsService,
      jasmine.createSpyObj('TranslateService', { instant: 'The registration failed' }),
      null,
      verificationTokenService,
      null,
      null,
      router,
    );
  });

  it('should show an error when the server refuses the verification token', () => {
    component.verificationToken = 'unknown-token';

    component.autologin();

    expect(notificationsService.error).toHaveBeenCalledWith('The registration failed');
    expect(router.navigate).not.toHaveBeenCalled();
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
