import { Request } from 'express';

import {
  getCmdiPath,
  HANDLE_PATH,
  isCmdiRequest,
} from './cmdi-request.util';

describe('CMDI request', () => {
  /**
   * @param bestType what express picks from the offered types for the Accept header
   */
  function request(bestType: string | false, query: Record<string, unknown> = {}): Request {
    return {
      accepts: (types: string[]) => types.includes(bestType as string) ? bestType : false,
      query,
      params: { 0: '11234/1-1' },
    } as unknown as Request;
  }

  it('should be recognized by the Accept header', () => {
    expect(isCmdiRequest(request('application/x-cmdi+xml'))).toBeTrue();
  });

  it('should be recognized by the format parameter', () => {
    expect(isCmdiRequest(request('html', { format: 'cmdi' }))).toBeTrue();
  });

  it('should not be a request that prefers HTML', () => {
    expect(isCmdiRequest(request('html'))).toBeFalse();
  });

  it('should not be a request for another type', () => {
    expect(isCmdiRequest(request(false))).toBeFalse();
  });

  it('should be only for an address with a handle', () => {
    expect('/handle/20.500.12801/1-1'.match(HANDLE_PATH)[1]).toEqual('20.500.12801/1-1');
    expect('/handle/abc/1-1'.match(HANDLE_PATH)[1]).toEqual('abc/1-1');
    expect('/handle/uuid/2c5a9f6e-0f6e-4b0e-9d7e-0a7f6a3f9d11').not.toMatch(HANDLE_PATH);
  });

  it('should go to the CMDI record of the handle', () => {
    expect(getCmdiPath(request(false))).toEqual('/cmdi/oai-metadata?metadataPrefix=cmdi&handle=11234%2F1-1');
  });
});
