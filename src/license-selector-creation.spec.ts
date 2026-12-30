describe('license-selector-creation', () => {
  const APACHE = 'http://opensource.org/licenses/Apache-2.0';
  const LGPL = 'http://opensource.org/licenses/LGPL-2.1';
  const LGPL_NAME = 'GNU Library or "Lesser" General Public License 2.1 (LGPL-2.1)';
  const LGPL_OR_LATER_NAME = 'GNU Library or "Lesser" General Public License 2.1 or later (LGPL-2.1)';

  let container: HTMLElement;
  let options: any;

  // jQuery is not in the tests, so only the parts that the script needs
  const jQueryStub = (arg: any): any => {
    if (typeof arg === 'function') {
      return arg();
    }
    if (arg.startsWith('<')) {
      return { appendTo: () => ({ licenseSelector: (opts: any) => options = opts }) };
    }
    const elements = Array.from(document.querySelectorAll(arg));
    return Object.assign(elements, {
      addClass: (name: string) => elements.forEach((element: Element) => element.classList.add(name)),
      removeClass: (name: string) => elements.forEach((element: Element) => element.classList.remove(name)),
    });
  };

  const selectedId = () => (document.getElementById('secret-selected-license-from-license-selector') as any).value;
  const isSupported = () => document.getElementById('aspect_submission_StepTransformer_item_license-not-supported-message').classList.contains('hidden');

  beforeAll(async () => {
    (window as any).$ = jQueryStub;
    await import('./license-selector-creation.js');
  });

  afterAll(() => {
    delete (window as any).$;
  });

  beforeEach(() => {
    container = document.createElement('div');
    container.innerHTML = `
      <span id="secret-selected-license-from-license-selector"></span>
      <button id="secret-change-button"></button>
      <div id="aspect_submission_StepTransformer_item_license-not-supported-message" class="hidden"></div>
      <ul id="aspect_submission_StepTransformer_list_license-list">
        <li><a name="license_22" href="${APACHE}">Apache License 2.0</a></li>
        <li><a name="license_28" href="http://opensource.org/licenses/GPL-2.0">GPL 2 or later</a></li>
        <li><a name="license_29" href="${LGPL}">${LGPL_NAME}</a></li>
        <li><a name="license_30" href="${LGPL}">${LGPL_OR_LATER_NAME}</a></li>
      </ul>`;
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('should find the Apache license of the server', () => {
    options.onLicenseSelected({ name: 'Apache License 2', url: options.licenses['apache-2'].url });

    expect(isSupported()).toBeTrue();
    expect(selectedId()).toBe('22');
  });

  it('should choose by the name when more licenses have the same address', () => {
    options.onLicenseSelected({ name: LGPL_OR_LATER_NAME, url: LGPL });
    expect(selectedId()).toBe('30');

    options.onLicenseSelected({ name: LGPL_NAME, url: LGPL });
    expect(selectedId()).toBe('29');
  });

  it('should choose by the address when the name is different', () => {
    options.onLicenseSelected({ name: 'GNU General Public License 2 or later (GPL-2.0)', url: 'http://opensource.org/licenses/GPL-2.0' });

    expect(isSupported()).toBeTrue();
    expect(selectedId()).toBe('28');
  });

  it('should say that a license which the server does not have is not supported', () => {
    options.onLicenseSelected({ name: 'Unknown', url: 'http://example.com/unknown' });

    expect(isSupported()).toBeFalse();
  });
});
