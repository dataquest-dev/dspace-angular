import {
  SSRConfig,
  SsrExcludePatterns,
} from '../../config/ssr-config.interface';

/**
 * Regular expressions of ssr.excludePathPatterns. server.ts creates them once at startup.
 * They are not needed when SSR is disabled, so a wrong pattern does not stop the server then.
 * @param ssr SSR part of the UI configuration
 */
export function getSsrExcludePatterns(ssr: SSRConfig): RegExp[] {
  if (!ssr.enabled) {
    return [];
  }
  return ssr.excludePathPatterns.map((p: SsrExcludePatterns) => new RegExp(p.pattern, p.flag ?? ''));
}
