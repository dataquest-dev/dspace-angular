/**
 * Put the UI namespace in front of every path in robots.txt, because crawlers match the rules from the root of the host.
 * @param robotsTxt robots.txt with paths relative to the UI
 * @param nameSpace UI namespace, for example /repository
 */
export function addNameSpaceToRobotsTxt(robotsTxt: string, nameSpace: string): string {
  const prefix = nameSpace.replace(/\/$/, '');
  // The rule for the whole UI, "Disallow: /", has to cover also the namespace without the slash at the end
  return prefix ? robotsTxt.replace(/^(Allow|Disallow): (\/$|(?=\/))/gm, `$1: ${prefix}`) : robotsTxt;
}
