import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import {
  BehaviorSubject,
  EMPTY,
  of,
} from 'rxjs';

import { DspaceRestService } from '../dspace-rest/dspace-rest.service';
import { XSRFService } from '../xsrf/xsrf.service';
import { RequestExecuteAction } from './request.actions';
import { RequestEffects } from './request.effects';
import {
  GetRequest,
  HeadRequest,
  PostRequest,
} from './request.models';
import { RequestService } from './request.service';
import { RestRequest } from './rest-request.model';

describe('RequestEffects', () => {
  let restApi: jasmine.SpyObj<DspaceRestService>;
  let tokenInitialized$: BehaviorSubject<boolean>;

  const execute = (request: RestRequest) => {
    restApi = jasmine.createSpyObj('restApi', { request: EMPTY });
    tokenInitialized$ = new BehaviorSubject(false);
    TestBed.configureTestingModule({
      providers: [
        RequestEffects,
        provideMockActions(() => of(new RequestExecuteAction(request.uuid))),
        { provide: DspaceRestService, useValue: restApi },
        { provide: RequestService, useValue: { getByUUID: () => of({ request }) } },
        { provide: XSRFService, useValue: { tokenInitialized$ } },
      ],
    });
    TestBed.inject(RequestEffects).execute.subscribe();
  };

  [GetRequest, HeadRequest].forEach((requestType) => {
    it(`should send a ${requestType.name} without an XSRF token`, () => {
      execute(new requestType('id', 'href'));
      expect(restApi.request).toHaveBeenCalledTimes(1);
    });
  });

  it('should not send a PostRequest without an XSRF token', () => {
    execute(new PostRequest('id', 'href'));
    expect(restApi.request).not.toHaveBeenCalled();
  });
});
