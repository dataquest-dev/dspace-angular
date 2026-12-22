import JSON5 from 'json5';

describe('Czech translations', () => {
  let en: Record<string, string | string[]>;
  let cs: Record<string, string | string[]>;

  beforeAll(async () => {
    const read = async (lang: string) => JSON5.parse(await (await fetch(`assets/i18n/${lang}.json5`)).text());
    en = await read('en');
    cs = await read('cs');
  });

  it('should have a text for every English key', () => {
    expect(Object.keys(en).filter((key) => !(key in cs))).toEqual([]);
  });

  it('should not use a parameter that the English text does not have', () => {
    // Some texts are a list of parts
    const parameters = (text: string | string[]) => Array.from([text].flat().join(' ').matchAll(/{{\s*(.*?)\s*}}/g), (match) => match[1]);

    expect(Object.keys(cs).filter((key) => key in en && parameters(cs[key]).some((name) => !parameters(en[key]).includes(name)))).toEqual([]);
  });

  it('should have a heading for the results of a search from the home page', () => {
    expect(en['homepage.search.results.head']).toBe('Search Results');
    expect(cs['homepage.search.results.head']).toBe('Výsledky vyhledávání');
  });
});
