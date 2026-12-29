import { SSRConfig } from '../../config/ssr-config.interface';
import { getSsrExcludePatterns } from './ssr-exclude.util';

describe('getSsrExcludePatterns', () => {
  function config(pattern: string, flag?: string, enabled = true): SSRConfig {
    return { enabled, excludePathPatterns: [{ pattern, flag }] } as SSRConfig;
  }

  it('should match the case of the path when the pattern has no flag', () => {
    const [pattern] = getSsrExcludePatterns(config('^/search$'));
    expect(pattern.test('/search')).toBeTrue();
    expect(pattern.test('/Search')).toBeFalse();
  });

  it('should ignore the case of the path when the pattern has the flag "i"', () => {
    const [pattern] = getSsrExcludePatterns(config('^/search$', 'i'));
    expect(pattern.test('/Search')).toBeTrue();
  });

  it('should not fail when the flag is empty', () => {
    const [pattern] = getSsrExcludePatterns(config('^/search$', null));
    expect(pattern.test('/search')).toBeTrue();
  });

  it('should match the same path again when the pattern has the flag "g" or "y"', () => {
    ['g', 'y', 'gi'].forEach((flag: string) => {
      const [pattern] = getSsrExcludePatterns(config('^/search$', flag));
      expect([1, 2, 3].map(() => pattern.test('/search'))).toEqual([true, true, true]);
    });
  });

  it('should not fail on a wrong pattern when SSR is disabled', () => {
    expect(getSsrExcludePatterns(config('(', undefined, false))).toEqual([]);
  });
});
