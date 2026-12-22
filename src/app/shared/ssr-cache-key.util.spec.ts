import { Request } from 'express';

import { LANG_COOKIE } from '../core/locale/locale.service';
import { getSsrCacheKey } from './ssr-cache-key.util';

describe('getSsrCacheKey', () => {
  function request(protocol: string, host: string, cookies: Record<string, string> = {}, acceptLanguage?: string): Request {
    return { url: '/static/about', protocol, get: () => host, cookies, headers: { 'accept-language': acceptLanguage } } as unknown as Request;
  }

  const keyFor = (acceptLanguage?: string, cookies = {}) => getSsrCacheKey(request('https', 'repo.example', cookies, acceptLanguage));

  it('should separate renders for different language cookies', () => {
    expect(getSsrCacheKey(request('https', 'repo.example', { [LANG_COOKIE]: 'cs' })))
      .not.toEqual(getSsrCacheKey(request('https', 'repo.example', { [LANG_COOKIE]: 'en' })));
  });

  it('should separate renders for different browser languages when there is no language cookie', () => {
    expect(keyFor('cs,en;q=0.8')).not.toEqual(keyFor('en,cs;q=0.8'));
    expect(keyFor('cs,en;q=0.8')).toEqual(keyFor('en', { [LANG_COOKIE]: 'cs' }));
  });

  it('should use one key for all header values that give the same language', () => {
    expect(keyFor('xx,cs;q=0.5')).toEqual(keyFor('cs,en;q=0.8'));
    expect(keyFor('xx')).toEqual(keyFor(undefined));
    expect(keyFor('xx')).toEqual(keyFor('en-US,en;q=0.9'));
  });

  it('should ignore the browser language when there is a language cookie', () => {
    expect(keyFor('en', { [LANG_COOKIE]: 'cs' })).toEqual(keyFor('de', { [LANG_COOKIE]: 'cs' }));
  });

  it('should ignore a language cookie with an unknown language', () => {
    expect(keyFor('cs', { [LANG_COOKIE]: 'xx' })).toEqual(keyFor('cs'));
  });

  it('should separate renders for different request origins', () => {
    const key = getSsrCacheKey(request('https', 'repo.example'));
    expect(getSsrCacheKey(request('https', 'other.example'))).not.toEqual(key);
    expect(getSsrCacheKey(request('http', 'repo.example'))).not.toEqual(key);
  });
});
