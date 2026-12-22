import {
  ChangeDetectionStrategy,
  Component,
  NO_ERRORS_SCHEMA,
  SimpleChange,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { Router } from '@angular/router';
import { NgbModalModule } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  of,
  Subject,
} from 'rxjs';

import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { BundleDataService } from '../../core/data/bundle-data.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { buildPaginatedList } from '../../core/data/paginated-list.model';
import { LocaleService } from '../../core/locale/locale.service';
import { MetadataBitstream } from '../../core/metadata/metadata-bitstream.model';
import { RegistryService } from '../../core/registry/registry.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { Bundle } from '../../core/shared/bundle.model';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { HALLink } from '../../core/shared/hal-link.model';
import { Item } from '../../core/shared/item.model';
import { PageInfo } from '../../core/shared/page-info.model';
import { ResourceType } from '../../core/shared/resource-type';
import { RouterMock } from '../../shared/mocks/router.mock';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { ClarinLicenseInfoComponent } from '../clarin-license-info/clarin-license-info.component';
import { PreviewSectionComponent } from '../simple/field-components/preview-section/preview-section.component';
import { ClarinFilesSectionComponent } from './clarin-files-section.component';

/** The item page is also OnPush, so it is not rendered again without a notice. */
@Component({
  template: '<ds-clarin-files-section itemHandle="123456789/22"></ds-clarin-files-section>',
  imports: [
    ClarinFilesSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ItemPageTestComponent {}

describe('ClarinFilesSectionComponent', () => {
  let component: ClarinFilesSectionComponent;
  let fixture: ComponentFixture<ClarinFilesSectionComponent>;

  let mockRegistryService: any;
  let halService: any;
  let bitstreamDataService: jasmine.SpyObj<BitstreamDataService>;
  let bundleDataService: jasmine.SpyObj<BundleDataService>;

  const ROOT_HREF = 'http://localhost:8080/server/api';

  function createMetadataBitstream(name: string, canPreview: boolean = true): MetadataBitstream {
    const bs = new MetadataBitstream();
    bs.id = '70ccc608-f6a5-4c96-ab2d-53bc56ae8ebe';
    bs.name = name;
    bs.description = 'test';
    bs.fileSize = 1024;
    bs.checksum = 'abc';
    bs.type = new ResourceType('item');
    bs.fileInfo = [];
    bs.format = 'text';
    bs.canPreview = canPreview;
    bs._links = {
      self: new HALLink(),
      schema: new HALLink(),
    };
    bs._links.self.href = '';
    bs._links.schema.href = '';
    return bs;
  }

  const createBundle = (name: string): Bundle => Object.assign(new Bundle(), { metadata: { 'dc.title': [{ value: name }] } });

  const createFilesPage = (currentPage: number, totalPages: number, name: string) => createSuccessfulRemoteDataObject$(
    buildPaginatedList(new PageInfo({ elementsPerPage: 1, totalElements: totalPages, totalPages, currentPage }),
      [Object.assign(new Bitstream(), { name })]));

  // Set up the mock service's getMetadataBitstream method to return a simple stream
  const metadatabitstream = createMetadataBitstream('test', false);

  const mockItem: Item = Object.assign(new Item(), {
    bundles: createSuccessfulRemoteDataObject$(createPaginatedList([])),
    metadata: {
      'local.files.size': [
        {
          language: 'en_US',
          value: '123',
        },
      ],
    },
  });

  const configurationServiceSpy = jasmine.createSpyObj('configurationService', {
    findByPropertyName: createSuccessfulRemoteDataObject$({ values: ['123456'] }),
  });

  beforeEach(async () => {
    mockRegistryService = jasmine.createSpyObj('RegistryService', {
      getMetadataBitstream: createSuccessfulRemoteDataObject$(createPaginatedList([metadatabitstream])),
    });
    bitstreamDataService = jasmine.createSpyObj('BitstreamDataService', ['findAllByBundle']);
    bundleDataService = jasmine.createSpyObj('BundleDataService', {
      findAllByItem: createSuccessfulRemoteDataObject$(createPaginatedList([createBundle('ORIGINAL')])),
    });
    halService = Object.assign(new HALEndpointServiceStub('some url'), {
      getRootHref: () => ROOT_HREF,
    });

    await TestBed.configureTestingModule({
      imports: [
        ClarinFilesSectionComponent,
        NgbModalModule,
        TranslateModule.forRoot(),
      ],
      providers: [
        { provide: RegistryService, useValue: mockRegistryService },
        { provide: Router, useValue: new RouterMock() },
        { provide: HALEndpointService, useValue: halService },
        { provide: ConfigurationDataService, useValue: configurationServiceSpy },
        { provide: BitstreamDataService, useValue: bitstreamDataService },
        { provide: BundleDataService, useValue: bundleDataService },
        { provide: LocaleService, useValue: { getCurrentLanguageCode: () => of('en') } },
      ],
    })
      .overrideComponent(ClarinFilesSectionComponent, {
        remove: { imports: [ClarinLicenseInfoComponent, PreviewSectionComponent] },
        add: { schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ClarinFilesSectionComponent);
    component = fixture.componentInstance;
    component.item = mockItem;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('when the item has more files than fit on one page', () => {
    const changeItem = (files: MetadataBitstream[], totalElements: number, pagesWithPreview: number[] = []) => {
      mockRegistryService.getMetadataBitstream.and.callFake((handle, type, { currentPage }) => createSuccessfulRemoteDataObject$(
        buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements, totalPages: Math.ceil(totalElements / 20), currentPage }),
          currentPage === 1 ? files : [createMetadataBitstream('b.txt', pagesWithPreview.includes(currentPage))])));
      component.itemHandle = '123456789/20';
      component.ngOnChanges({ itemHandle: new SimpleChange(undefined, component.itemHandle, false) });
    };

    it('should request only the first page but count all files', () => {
      changeItem([createMetadataBitstream('file.txt')], 21);

      expect(mockRegistryService.getMetadataBitstream)
        .toHaveBeenCalledWith('123456789/20', 'ORIGINAL', { currentPage: 1, elementsPerPage: 20 });
      expect(component.filesCount.value).toBe(21);
    });

    it('should show the curl button only when a file can be previewed', () => {
      changeItem([createMetadataBitstream('a.txt', false), createMetadataBitstream('b.txt', true)], 21);
      expect(component.canShowCurlDownload.value).toBeTrue();

      changeItem([createMetadataBitstream('a.txt', false)], 21);
      expect(component.canShowCurlDownload.value).toBeFalse();
    });

    it('should have buttons for the downloads, so the keyboard reaches them', () => {
      const openCommandModal = spyOn(component, 'openCommandModal');
      const downloadFiles = spyOn(component, 'downloadFiles');
      changeItem([createMetadataBitstream('a.txt')], 21);
      component.totalFileSizes.next(2);
      component.downloadZipMinFileSize.next(1);
      component.downloadZipMaxFileSize.next(3);
      component.downloadZipMinFileCount.next(1);
      fixture.detectChanges();

      const buttons: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('button.btn-download'));
      buttons.forEach((button) => button.click());

      expect(openCommandModal).toHaveBeenCalledTimes(1);
      expect(downloadFiles).toHaveBeenCalledTimes(1);
    });

    it('should hide the buttons of the previous item until the new files are loaded', () => {
      changeItem([createMetadataBitstream('a.txt')], 21);
      mockRegistryService.getMetadataBitstream.and.returnValue(createFailedRemoteDataObject$('error', 500));

      component.itemHandle = '123456789/21';
      component.ngOnChanges({ itemHandle: new SimpleChange('123456789/20', component.itemHandle, false) });

      expect(component.filesCount.value).toBe(0);
      expect(component.canShowCurlDownload.value).toBeFalse();
    });

    it('should load the next pages until a file can be previewed', () => {
      mockRegistryService.getMetadataBitstream.calls.reset();
      changeItem([createMetadataBitstream('a.txt', false)], 80, [2]);

      expect(component.canShowCurlDownload.value).toBeTrue();
      expect(component.filesCount.value).toBe(80);
      expect(mockRegistryService.getMetadataBitstream.calls.allArgs().map((args) => args[2].currentPage)).toEqual([1, 2]);
    });

    it('should render the curl button when a later page comes after the item page was rendered', () => {
      const createPage = (currentPage: number, canPreview: boolean) => createSuccessfulRemoteDataObject(
        buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements: 21, totalPages: 2, currentPage }),
          [createMetadataBitstream('a.txt', canPreview)]));
      const secondPage$ = new Subject();
      mockRegistryService.getMetadataBitstream.and.callFake((handle, type, { currentPage }) =>
        currentPage === 1 ? of(createPage(1, false)) : secondPage$);
      const pageFixture = TestBed.createComponent(ItemPageTestComponent);
      const isShown = () => pageFixture.nativeElement.querySelector('.btn-download:not(#download-all-button)') !== null;

      pageFixture.detectChanges();
      expect(isShown()).toBeFalse();

      secondPage$.next(createPage(2, true));
      pageFixture.detectChanges();
      expect(isShown()).toBeTrue();
    });

    it('should not load the next pages on the server', () => {
      (component as any).platformId = 'server';
      mockRegistryService.getMetadataBitstream.calls.reset();
      changeItem([createMetadataBitstream('a.txt', false)], 80, [2]);

      expect(mockRegistryService.getMetadataBitstream).toHaveBeenCalledTimes(1);
    });

    it('should not request more files when a file of the first page can be previewed', () => {
      mockRegistryService.getMetadataBitstream.calls.reset();
      changeItem([createMetadataBitstream('a.txt')], 21);

      expect(mockRegistryService.getMetadataBitstream).toHaveBeenCalledTimes(1);
    });

    it('should put the files of all pages and all ORIGINAL bundles into the curl command', () => {
      const bundles = ['ORIGINAL', 'TEXT', 'ORIGINAL'].map(createBundle);
      bundleDataService.findAllByItem.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList(bundles)));
      bitstreamDataService.findAllByBundle.and.returnValues(
        createFilesPage(1, 2, 'first.txt'), createFilesPage(2, 2, 'second.txt'), createFilesPage(1, 1, 'third.txt'));

      component.openCommandModal('content');

      expect(bitstreamDataService.findAllByBundle.calls.allArgs().map(([bundle, options]) => [bundle, options.currentPage]))
        .toEqual([[bundles[0], 1], [bundles[0], 2], [bundles[2], 1]]);
      expect(component.command.match(/-o "[^"]+"/g)).toEqual(['-o "first.txt"', '-o "second.txt"', '-o "third.txt"']);
    });

    const createBundlePage = (currentPage: number, name: string) => createSuccessfulRemoteDataObject$(
      buildPaginatedList(new PageInfo({ elementsPerPage: 1, totalElements: 2, totalPages: 2, currentPage }), [createBundle(name)]));

    it('should put the files of ORIGINAL bundles from every page of bundles into the curl command', () => {
      bundleDataService.findAllByItem.and.returnValues(createBundlePage(1, 'TEXT'), createBundlePage(2, 'ORIGINAL'));
      bitstreamDataService.findAllByBundle.and.returnValue(createFilesPage(1, 1, 'second.txt'));

      component.openCommandModal('content');

      expect(bundleDataService.findAllByItem).toHaveBeenCalledWith(mockItem, jasmine.objectContaining({ currentPage: 2 }));
      expect(component.commandFailed).toBeFalse();
      expect(component.command).toContain('-o "second.txt"');
    });

    it('should reject a partial command when a later bundle page fails', () => {
      bundleDataService.findAllByItem.and.returnValues(createBundlePage(1, 'ORIGINAL'), createFailedRemoteDataObject$('error', 500));
      bitstreamDataService.findAllByBundle.and.returnValue(createFilesPage(1, 1, 'first.txt'));

      component.openCommandModal('content');

      expect(component.commandFailed).toBeTrue();
      expect(component.command).toBeUndefined();
    });

    it('should report an error when the bundles change while their pages are read', () => {
      const emptyPage = createSuccessfulRemoteDataObject$(
        buildPaginatedList(new PageInfo({ elementsPerPage: 1, totalElements: 1, totalPages: 1, currentPage: 2 }), []));
      bundleDataService.findAllByItem.and.returnValues(createBundlePage(1, 'ORIGINAL'), emptyPage);
      bitstreamDataService.findAllByBundle.and.returnValue(createFilesPage(1, 1, 'first.txt'));

      component.openCommandModal('content');

      expect(component.commandFailed).toBeTrue();
      expect(component.command).toBeUndefined();
    });

    it('should report an error when the files change while their pages are read', () => {
      const emptyPage = createSuccessfulRemoteDataObject$(
        buildPaginatedList(new PageInfo({ elementsPerPage: 1, totalElements: 1, totalPages: 1, currentPage: 2 }), []));
      bitstreamDataService.findAllByBundle.and.returnValues(createFilesPage(1, 2, 'first.txt'), emptyPage);

      component.openCommandModal('content');

      expect(component.commandFailed).toBeTrue();
      expect(component.command).toBeUndefined();
    });

    it('should report an error instead of a command without any file', () => {
      bundleDataService.findAllByItem.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));

      component.openCommandModal('content');

      expect(component.command).toBeUndefined();
      expect(component.commandFailed).toBeTrue();
    });

    it('should report an error instead of a command without some files', () => {
      bitstreamDataService.findAllByBundle.and.returnValues(
        createFilesPage(1, 2, 'first.txt'), createFailedRemoteDataObject$('error', 500));

      component.openCommandModal('content');

      expect(component.command).toBeUndefined();
      expect(component.commandFailed).toBeTrue();
    });
  });

  it('should show the ZIP button up to the maximal size, including it', () => {
    component.downloadZipMinFileSize.next(10);
    component.downloadZipMaxFileSize.next(100);
    component.downloadZipMinFileCount.next(1);
    component.filesCount.next(2);
    const isShown = (size: number) => {
      component.totalFileSizes.next(size);
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('#download-all-button') !== null;
    };

    expect([99, 100, 101].map(isShown)).toEqual([true, true, false]);
  });

  describe('generateCurlCommand', () => {
    const BASE = `${ROOT_HREF}/core/bitstreams/handle`;

    it('should generate a curl command for a single file', () => {
      component.itemHandle = '123456789/1';
      component.generateCurlCommand(['simple.txt']);
      expect(component.command).toBe(
        `curl -o "simple.txt" "${BASE}/123456789/1?filename=simple.txt"`,
      );
    });

    it('should generate a curl command for multiple files', () => {
      component.itemHandle = '123456789/2';
      component.generateCurlCommand([
        'file1.txt',
        'file2.txt',
      ]);
      expect(component.command).toBe(
        `curl -o "file1.txt" "${BASE}/123456789/2?filename=file1.txt" ` +
        `-o "file2.txt" "${BASE}/123456789/2?filename=file2.txt"`,
      );
    });

    it('should percent-encode spaces in URL but keep real name in -o', () => {
      component.itemHandle = '123456789/3';
      component.generateCurlCommand(['my file.txt']);
      expect(component.command).toBe(
        `curl -o "my file.txt" "${BASE}/123456789/3?filename=my%20file.txt"`,
      );
    });

    it('should percent-encode parentheses in URL but keep real name in -o', () => {
      component.itemHandle = '123456789/4';
      component.generateCurlCommand(['logo (2).png']);
      expect(component.command).toBe(
        `curl -o "logo (2).png" "${BASE}/123456789/4?filename=logo%20%282%29.png"`,
      );
    });

    it('should percent-encode plus signs in URL', () => {
      component.itemHandle = '123456789/5';
      component.generateCurlCommand(['dtq+logo.png']);
      expect(component.command).toBe(
        `curl -o "dtq+logo.png" "${BASE}/123456789/5?filename=dtq%2Blogo.png"`,
      );
    });

    it('should handle mixed special characters in multiple files', () => {
      component.itemHandle = '123456789/6';
      component.generateCurlCommand([
        'dtq+logo (2).png',
        'Screenshot 1.png',
      ]);
      expect(component.command).toBe(
        `curl -o "dtq+logo (2).png" "${BASE}/123456789/6?filename=dtq%2Blogo%20%282%29.png" ` +
        `-o "Screenshot 1.png" "${BASE}/123456789/6?filename=Screenshot%201.png"`,
      );
    });

    it('should preserve UTF-8 characters in -o filename and encode in URL', () => {
      component.itemHandle = '123456789/9';
      component.generateCurlCommand(['M\u00e9di\u00e1 (3).jfif']);
      expect(component.command).toBe(
        `curl -o "M\u00e9di\u00e1 (3).jfif" "${BASE}/123456789/9?filename=M%C3%A9di%C3%A1%20%283%29.jfif"`,
      );
    });

    it('should escape double quotes in filenames', () => {
      component.itemHandle = '123456789/10';
      component.generateCurlCommand(['file "quoted".txt']);
      expect(component.command).toBe(
        `curl -o "file \\"quoted\\".txt" "${BASE}/123456789/10?filename=file%20%22quoted%22.txt"`,
      );
    });

    it('should handle filenames containing a literal percent sign', () => {
      component.itemHandle = '123456789/11';
      component.generateCurlCommand(['100% done.txt']);
      expect(component.command).toBe(
        `curl -o "100% done.txt" "${BASE}/123456789/11?filename=100%25%20done.txt"`,
      );
    });

    it('should handle complex filename with diacritics, plus, hash, and unmatched paren', () => {
      component.itemHandle = '123456789/12';
      component.generateCurlCommand(['M\u00e9di\u00e1 (+)\u00239) ano']);
      expect(component.command).toBe(
        `curl -o "M\u00e9di\u00e1 (+)\u00239) ano" "${BASE}/123456789/12?filename=M%C3%A9di%C3%A1%20%28%2B%29%239%29%20ano"`,
      );
    });

    it('should escape dollar signs and backticks in filenames for shell safety', () => {
      component.itemHandle = '123456789/14';
      component.generateCurlCommand(['price$100.txt']);
      expect(component.command).toBe(
        `curl -o "price\\$100.txt" "${BASE}/123456789/14?filename=price%24100.txt"`,
      );
    });

    it('should send the file name as the filename query parameter, not as a path segment', () => {
      const name = 'a "b" & c=d?e/f+g.txt';
      component.itemHandle = '123456789/15';
      component.generateCurlCommand([name]);

      const url = new URL(component.command.match(/"(http[^"]+)"$/)[1]);
      expect(url.pathname).toBe(`${new URL(BASE).pathname}/123456789/15`);
      expect(Array.from(url.searchParams.keys())).toEqual(['filename']);
      expect(url.searchParams.get('filename')).toBe(name);
    });
  });
});
