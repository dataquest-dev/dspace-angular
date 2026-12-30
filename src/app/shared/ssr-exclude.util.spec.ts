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
      expect([1, 2, 3].map(() => '/search'.search(pattern))).toEqual([0, 0, 0]);
    });
  });

  it('should match only the start of the path when the pattern has the flag "y"', () => {
    const [pattern] = getSsrExcludePatterns(config('/search', 'y'));
    expect('/search/advanced'.search(pattern)).toBe(0);
    expect('/browse/search'.search(pattern)).toBe(-1);
  });

  it('should not fail on a wrong pattern when SSR is disabled', () => {
    expect(getSsrExcludePatterns(config('(', undefined, false))).toEqual([]);
  });
});
