import { createFailedRemoteDataObject$ } from '../../shared/remote-data.utils';
import { AutoregistrationComponent } from './autoregistration.component';

describe('AutoregistrationComponent', () => {
  let component: AutoregistrationComponent;
  let notificationsService;

  beforeEach(() => {
    notificationsService = jasmine.createSpyObj('NotificationsService', ['error']);
    component = new AutoregistrationComponent(
      null,
      jasmine.createSpyObj('RequestService', { generateRequestId: 'request-id', send: undefined }),
      jasmine.createSpyObj('HALEndpointService', { getRootHref: 'https://rest.api' }),
      jasmine.createSpyObj('RemoteDataBuildService', { buildFromRequestUUID: createFailedRemoteDataObject$('Not found', 404) }),
      notificationsService,
      jasmine.createSpyObj('TranslateService', { instant: 'The registration failed' }),
      null,
      null,
      null,
      null,
    );
  });

  it('should show an error when the server refuses the verification token', () => {
    component.verificationToken = 'unknown-token';

    component.autologin();

    expect(notificationsService.error).toHaveBeenCalledWith('The registration failed');
  });
});
