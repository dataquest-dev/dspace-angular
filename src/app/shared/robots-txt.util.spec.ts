import { addNameSpaceToRobotsTxt } from './robots-txt.util';

describe('addNameSpaceToRobotsTxt', () => {
  const robotsTxt = [
    'Sitemap: https://repo.example.org/repository/sitemap_index.xml',
    'User-agent: *',
    '# "Disallow: /search" only matches paths that start with /search',
    'Disallow: /search',
    'Disallow: /collections/*/search',
    'Disallow: /*?f.',
    'User-agent: Zao',
    'Disallow: /',
  ].join('\n');

  it('should put the namespace in front of every rule and nothing else', () => {
    expect(addNameSpaceToRobotsTxt(robotsTxt, '/repository').split('\n')).toEqual([
      'Sitemap: https://repo.example.org/repository/sitemap_index.xml',
      'User-agent: *',
      '# "Disallow: /search" only matches paths that start with /search',
      'Disallow: /repository/search',
      'Disallow: /repository/collections/*/search',
      'Disallow: /repository/*?f.',
      'User-agent: Zao',
      'Disallow: /repository',
    ]);
  });

  it('should keep the rules of a UI without a namespace', () => {
    expect(addNameSpaceToRobotsTxt(robotsTxt, '/')).toEqual(robotsTxt);
  });
});
