import { Request } from 'express';

import { environment } from '../../environments/environment';
import { LANG_COOKIE } from '../core/locale/locale.service';
import { ServerCookieService } from '../core/services/server-cookie.service';

/**
 * Key of a server-side rendered page in the SSR page caches (see server.ts).
 * Besides path and query, an anonymous render depends on the request origin (protocol and Host header)
 * and on the language, so they are part of the key.
 * @param req current request
 */
export function getSsrCacheKey(req: Request): string {
  return JSON.stringify([req.protocol, req.get('host'), getRenderLanguage(req), req.url]);
}

/**
 * Language of the server-side render, chosen the same way as in LocaleService.getCurrentLanguageCode.
 * The key holds the chosen language, because a key per header value would fill the cache with copies of the same page.
 */
function getRenderLanguage(req: Request): string {
  const activeCodes = environment.languages.filter(({ active }) => active).map(({ code }) => code);
  const cookieLanguage = new ServerCookieService(req).get(LANG_COOKIE);
  if (activeCodes.includes(cookieLanguage)) {
    return cookieLanguage;
  }
  return (req.headers['accept-language'] ?? '').split(',')
    .map((language) => language.split(';')[0])
    .find((language) => activeCodes.some((code) => code.toLowerCase() === language.toLowerCase())) ?? environment.fallbackLanguage;
}
