import { getTestScheduler } from 'jasmine-marbles';
import {
  BehaviorSubject,
  of,
} from 'rxjs';
import { TestScheduler } from 'rxjs/testing';

import { FormFieldMetadataValueObject } from '../../shared/form/builder/models/form-field-metadata-value.model';
import { getMockRemoteDataBuildService } from '../../shared/mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../shared/mocks/request.service.mock';
import { createSuccessfulRemoteDataObject$ } from '../../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { RemoteDataBuildService } from '../cache/builders/remote-data-build.service';
import {
  GetRequest,
  SubmissionDeleteRequest,
  SubmissionPatchRequest,
  SubmissionPostRequest,
  SubmissionRequest,
} from '../data/request.models';
import { RequestService } from '../data/request.service';
import { RequestEntry } from '../data/request-entry.model';
import { RequestEntryState } from '../data/request-entry-state.model';
import { SubmissionRestService } from './submission-rest.service';

describe('SubmissionRestService test suite', () => {
  let scheduler: TestScheduler;
  let service: SubmissionRestService;
  let requestService: RequestService;
  let rdbService: RemoteDataBuildService;
  let halService: any;

  const resourceEndpointURL = 'https://rest.api/endpoint';
  const resourceEndpoint = 'workspaceitems';
  const resourceScope = '260';
  const body = { test: new FormFieldMetadataValueObject('test') };
  const resourceHref = resourceEndpointURL + '/' + resourceEndpoint + '/' + resourceScope + '?embed=item,sections,collection';
  const timestampResponse = 1545994811992;

  function initTestService() {
    return new SubmissionRestService(
      rdbService,
      requestService,
      halService,
    );
  }

  beforeEach(() => {
    requestService = getMockRequestService(of(Object.assign(new RequestEntry(), {
      request: new SubmissionRequest('mock-request-uuid', 'mock-request-href'),
    })));
    rdbService = getMockRemoteDataBuildService();
    scheduler = getTestScheduler();
    halService = new HALEndpointServiceStub(resourceEndpointURL);
    service = initTestService();

  });

  describe('deleteById', () => {
    it('should send a new SubmissionDeleteRequest', () => {
      const expected = new SubmissionDeleteRequest(requestService.generateRequestId(), resourceHref);
      scheduler.schedule(() => service.deleteById(resourceScope, resourceEndpoint).subscribe());
      scheduler.flush();

      expect(requestService.send).toHaveBeenCalledWith(expected);
    });
  });

  describe('getDataById', () => {
    it('should send a new SubmissionRequest', () => {
      const expected = new SubmissionRequest(requestService.generateRequestId(), resourceHref);
      scheduler.schedule(() => service.getDataById(resourceEndpoint, resourceScope).subscribe());
      scheduler.flush();

      expect(requestService.send).toHaveBeenCalledWith(expected, false);
    });

    describe('while another GET of the item is running', () => {
      const runningGet = (href: string) => {
        const entry$ = new BehaviorSubject(Object.assign(new RequestEntry(), {
          request: new GetRequest('running-request-uuid', href),
          state: RequestEntryState.ResponsePending,
        }));
        (requestService.getByHref as jasmine.Spy).and.returnValue(entry$);
        return entry$;
      };

      it('should wait for it when it has other embeds, because its response has no sections', () => {
        const entry$ = runningGet(resourceHref.replace('?embed=item,sections,collection', '?embed=item&embed=collection'));
        service.getDataById(resourceEndpoint, resourceScope).subscribe();
        expect(requestService.send).not.toHaveBeenCalled();

        entry$.next(Object.assign(new RequestEntry(), entry$.value, { state: RequestEntryState.Success }));
        expect(requestService.send).toHaveBeenCalledTimes(1);
      });

      it('should not return its response, even when it has just arrived', () => {
        const now = Date.now();
        spyOn(Date.prototype, 'getTime').and.returnValue(now);
        const response = [{ sections: {} }];
        spyOn(rdbService, 'buildFromRequestUUID').and.callFake((uuid: string) => uuid === 'own-request-uuid' ?
          createSuccessfulRemoteDataObject$({ dataDefinition: response } as any, now + 1) :
          createSuccessfulRemoteDataObject$({ dataDefinition: [{}] } as any, now));
        const entry$ = runningGet(resourceHref.replace('?embed=item,sections,collection', '?embed=item&embed=collection'));
        const results = [];
        service.getDataById(resourceEndpoint, resourceScope).subscribe((result) => results.push(result));

        entry$.next(Object.assign(new RequestEntry(), entry$.value, { state: RequestEntryState.Success }));
        entry$.next(Object.assign(new RequestEntry(), { request: new SubmissionRequest('own-request-uuid', resourceHref) }));

        expect(results).toEqual([response]);
      });

      it('should not wait for the same request', () => {
        runningGet(resourceHref);
        service.getDataById(resourceEndpoint, resourceScope).subscribe();
        expect(requestService.send).toHaveBeenCalledTimes(1);
      });

      it('should return the response of the same request, also when it has just arrived', () => {
        const now = Date.now();
        spyOn(Date.prototype, 'getTime').and.returnValue(now);
        const response = [{ sections: {} }];
        spyOn(rdbService, 'buildFromRequestUUID').and.returnValue(
          createSuccessfulRemoteDataObject$({ dataDefinition: response } as any, now));
        runningGet(resourceHref);
        const results = [];
        service.getDataById(resourceEndpoint, resourceScope).subscribe((result) => results.push(result));

        expect(results).toEqual([response]);
      });

      it('should not wait for a stale request, because it does not block a new one', () => {
        const entry$ = runningGet(resourceHref.replace('?embed=item,sections,collection', '?embed=item&embed=collection'));
        entry$.next(Object.assign(new RequestEntry(), entry$.value, { state: RequestEntryState.ResponsePendingStale }));
        service.getDataById(resourceEndpoint, resourceScope).subscribe();
        expect(requestService.send).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('postToEndpoint', () => {
    it('should send a new SubmissionPostRequest', () => {
      const expected = new SubmissionPostRequest(requestService.generateRequestId(), resourceHref, body);
      scheduler.schedule(() => service.postToEndpoint(resourceEndpoint, body, resourceScope).subscribe());
      scheduler.flush();

      expect(requestService.send).toHaveBeenCalledWith(expected);
    });
  });

  describe('patchToEndpoint', () => {
    it('should send a new SubmissionPatchRequest', () => {
      const expected = new SubmissionPatchRequest(requestService.generateRequestId(), resourceHref, body);
      scheduler.schedule(() => service.patchToEndpoint(resourceEndpoint, body, resourceScope).subscribe());
      scheduler.flush();

      expect(requestService.send).toHaveBeenCalledWith(expected);
    });
  });
});
