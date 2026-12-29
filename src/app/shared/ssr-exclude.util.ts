import {
  SSRConfig,
  SsrExcludePatterns,
} from '../../config/ssr-config.interface';

/**
 * Regular expressions of ssr.excludePathPatterns. server.ts creates them once at startup.
 * @param ssr SSR part of the UI configuration
 */
export function getSsrExcludePatterns(ssr: SSRConfig): RegExp[] {
  return ssr.excludePathPatterns.map((p: SsrExcludePatterns) => new RegExp(p.pattern));
}
