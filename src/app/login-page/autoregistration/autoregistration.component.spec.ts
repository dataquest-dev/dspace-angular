import { ClarinVerificationToken } from '../../core/shared/clarin/clarin-verification-token.model';
import { createFailedRemoteDataObject$ } from '../../shared/remote-data.utils';
import { AutoregistrationComponent } from './autoregistration.component';

describe('AutoregistrationComponent', () => {
  let component: AutoregistrationComponent;
  let notificationsService;
  let rdbService;
  let router;

  beforeEach(() => {
    notificationsService = jasmine.createSpyObj('NotificationsService', ['error']);
    rdbService = jasmine.createSpyObj('RemoteDataBuildService', { buildFromRequestUUID: createFailedRemoteDataObject$('Not found', 404) });
    router = jasmine.createSpyObj('Router', ['navigate']);
    component = new AutoregistrationComponent(
      null,
      jasmine.createSpyObj('RequestService', { generateRequestId: 'request-id', send: undefined }),
      jasmine.createSpyObj('HALEndpointService', { getRootHref: 'https://rest.api' }),
      rdbService,
      notificationsService,
      jasmine.createSpyObj('TranslateService', { instant: 'The registration failed' }),
      null,
      null,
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

  it('should open the duplicate user page when the e-mail belongs to another account', () => {
    rdbService.buildFromRequestUUID.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
    component.verificationToken$.next(Object.assign(new ClarinVerificationToken(), { email: 'user@example.org' }));

    component.autologin();

    expect(router.navigate).toHaveBeenCalledWith(['/login/duplicate-user'], {
      queryParams: { email: 'user@example.org' },
      replaceUrl: true,
    });
    expect(notificationsService.error).not.toHaveBeenCalled();
  });
});
