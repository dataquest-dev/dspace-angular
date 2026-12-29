import { cold } from 'jasmine-marbles';
import {
  EMPTY,
  of,
} from 'rxjs';

import { environment } from '../../environments/environment';
import { PAGE_NOT_FOUND_PATH } from '../app-routing-paths';
import { BitstreamDataService } from '../core/data/bitstream-data.service';
import { RemoteData } from '../core/data/remote-data';
import { RequestEntryState } from '../core/data/request-entry-state.model';
import { BrowserHardRedirectService } from '../core/services/browser-hard-redirect.service';
import { HardRedirectService } from '../core/services/hard-redirect.service';
import { Bitstream } from '../core/shared/bitstream.model';
import { RouterStub } from '../shared/testing/router.stub';
import { legacyBitstreamURLRedirectGuard } from './legacy-bitstream-url-redirect.guard';

describe('legacyBitstreamURLRedirectGuard', () => {
  let resolver: any;
  let bitstreamDataService: BitstreamDataService;
  let remoteDataMocks: { [type: string]: RemoteData<Bitstream> };
  let route;
  let state;
  let hardRedirectService: HardRedirectService;
  let router: RouterStub;

  let bitstream: Bitstream;

  beforeEach(() => {
    route = {
      params: {},
      queryParams: {},
    };
    router = new RouterStub();
    hardRedirectService = new BrowserHardRedirectService(window.location);
    state = {};
    bitstream = Object.assign(new Bitstream(), {
      uuid: 'bitstream-id',
    });
    remoteDataMocks = {
      RequestPending: new RemoteData(undefined, 0, 0, RequestEntryState.RequestPending, undefined, undefined, undefined),
      ResponsePending: new RemoteData(undefined, 0, 0, RequestEntryState.ResponsePending, undefined, undefined, undefined),
      Success: new RemoteData(0, 0, 0, RequestEntryState.Success, undefined, bitstream, 200),
      NoContent: new RemoteData(0, 0, 0, RequestEntryState.Success, undefined, undefined, 204),
      Error: new RemoteData(0, 0, 0, RequestEntryState.Error, 'Internal server error', undefined, 500),
    };
    bitstreamDataService = {
      findByItemHandle: () => undefined,
    } as any;
    resolver = legacyBitstreamURLRedirectGuard;
  });

  describe(`resolve`, () => {
    describe(`For JSPUI-style URLs`, () => {
      beforeEach(() => {
        spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(EMPTY);
        route = Object.assign({}, route, {
          params: {
            prefix: '123456789',
            suffix: '1234',
            filename: 'some-file.pdf',
            sequence_id: '5',
          },
        });
      });
      it(`should call findByItemHandle with the handle, sequence id, and filename from the route`, () => {
        resolver(route, state, bitstreamDataService, hardRedirectService, router);
        expect(bitstreamDataService.findByItemHandle).toHaveBeenCalledWith(
          `${route.params.prefix}/${route.params.suffix}`,
          route.params.sequence_id,
          route.params.filename,
        );
      });
    });

    describe(`For XMLUI-style URLs`, () => {
      describe(`when there is a sequence query parameter`, () => {
        beforeEach(() => {
          route = Object.assign({}, route, {
            params: {
              prefix: '123456789',
              suffix: '1234',
              filename: 'some-file.pdf',
            },
            queryParams: {
              sequence: '5',
              isAllowed: 'y',
            },
          });
        });
        it(`should call findByItemHandle with the sequence from the queryParams`, () => {
          spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(EMPTY);
          resolver(route, state, bitstreamDataService, hardRedirectService, router);
          expect(bitstreamDataService.findByItemHandle).toHaveBeenCalledWith('123456789/1234', '5', 'some-file.pdf');
        });
        it(`should open the file that the server returns by the name when the sequence is unknown`, () => {
          spyOn(hardRedirectService, 'redirect');
          spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(of(remoteDataMocks.Success));
          resolver(route, state, bitstreamDataService, hardRedirectService, router).subscribe();
          expect(hardRedirectService.redirect).toHaveBeenCalledWith(jasmine.stringMatching('/bitstreams/bitstream-id/download$'), 301);
        });
        ['abc', '1?isAllowed=y', '-1', ['1', '1']].forEach((sequence) => {
          it(`should ask only for the name when the sequence is ${JSON.stringify(sequence)}`, () => {
            spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(EMPTY);
            route.queryParams = { sequence };
            resolver(route, state, bitstreamDataService, hardRedirectService, router);
            expect(bitstreamDataService.findByItemHandle).toHaveBeenCalledWith('123456789/1234', undefined, 'some-file.pdf');
          });
        });
        it(`should open the 404 page when the server finds no file`, () => {
          spyOn(hardRedirectService, 'redirect');
          spyOn(router, 'createUrlTree');
          spyOn(bitstreamDataService, 'findByItemHandle').and.callFake((handle: string, sequence: string) =>
            of(sequence === '5' ? remoteDataMocks.NoContent : remoteDataMocks.Success));
          resolver(route, state, bitstreamDataService, hardRedirectService, router).subscribe();
          expect(hardRedirectService.redirect).not.toHaveBeenCalled();
          expect(router.createUrlTree).toHaveBeenCalledWith([PAGE_NOT_FOUND_PATH]);
        });
      });
      describe(`when there is a sequenceId query parameter`, () => {
        beforeEach(() => {
          spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(EMPTY);
          route = Object.assign({}, route, {
            params: {
              prefix: '123456789',
              suffix: '1234',
              filename: 'some-file.pdf',
            },
            queryParams: {
              sequenceId: '5',
            },
          });
        });
        it(`should call findByItemHandle with the handle and filename from the route, and the sequence ID from the queryParams`, () => {
          resolver(route, state, bitstreamDataService, hardRedirectService, router);
          expect(bitstreamDataService.findByItemHandle).toHaveBeenCalledWith(
            `${route.params.prefix}/${route.params.suffix}`,
            route.queryParams.sequenceId,
            route.params.filename,
          );
        });
      });
      describe(`when there's no sequenceId query parameter`, () => {
        beforeEach(() => {
          spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(EMPTY);
          route = Object.assign({}, route, {
            params: {
              prefix: '123456789',
              suffix: '1234',
              filename: 'some-file.pdf',
            },
          });
        });
        it(`should call findByItemHandle with the handle, and filename from the route`, () => {
          resolver(route, state, bitstreamDataService, hardRedirectService, router);
          expect(bitstreamDataService.findByItemHandle).toHaveBeenCalledWith(
            `${route.params.prefix}/${route.params.suffix}`,
            undefined,
            route.params.filename,
          );
        });
      });
    });
    describe('should return and complete after the RemoteData has...', () => {
      it('...failed', () => {
        spyOn(router, 'createUrlTree').and.callThrough();
        spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(cold('a-b-c', {
          a: remoteDataMocks.RequestPending,
          b: remoteDataMocks.ResponsePending,
          c: remoteDataMocks.Error,
        }));
        resolver(route, state, bitstreamDataService, hardRedirectService, router).subscribe(() => {
          expect(bitstreamDataService.findByItemHandle).toHaveBeenCalled();
          expect(router.createUrlTree).toHaveBeenCalledWith([PAGE_NOT_FOUND_PATH]);
        });
      });

      it('...succeeded without content', () => {
        spyOn(router, 'createUrlTree').and.callThrough();
        spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(cold('a-b-c', {
          a: remoteDataMocks.RequestPending,
          b: remoteDataMocks.ResponsePending,
          c: remoteDataMocks.NoContent,
        }));
        resolver(route, state, bitstreamDataService, hardRedirectService, router).subscribe(() => {
          expect(bitstreamDataService.findByItemHandle).toHaveBeenCalled();
          expect(router.createUrlTree).toHaveBeenCalledWith([PAGE_NOT_FOUND_PATH]);
        });
      });

      it('...succeeded', () => {
        spyOn(hardRedirectService, 'redirect');
        spyOn(bitstreamDataService, 'findByItemHandle').and.returnValue(cold('a-b-c', {
          a: remoteDataMocks.RequestPending,
          b: remoteDataMocks.ResponsePending,
          c: remoteDataMocks.Success,
        }));
        resolver(route, state, bitstreamDataService, hardRedirectService, router).subscribe(() => {
          expect(bitstreamDataService.findByItemHandle).toHaveBeenCalled();
          const nameSpace = environment.ui.nameSpace?.replace(/\/$/, '') || '';
          expect(hardRedirectService.redirect).toHaveBeenCalledWith(nameSpace + `/bitstreams/${bitstream.uuid}/download`, 301);
        });
      });
    });
  });
});
