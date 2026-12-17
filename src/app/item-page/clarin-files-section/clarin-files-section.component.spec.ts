import {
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

import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { buildPaginatedList } from '../../core/data/paginated-list.model';
import { MetadataBitstream } from '../../core/metadata/metadata-bitstream.model';
import { RegistryService } from '../../core/registry/registry.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { HALLink } from '../../core/shared/hal-link.model';
import { Item } from '../../core/shared/item.model';
import { PageInfo } from '../../core/shared/page-info.model';
import { ResourceType } from '../../core/shared/resource-type';
import { RouterMock } from '../../shared/mocks/router.mock';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../../shared/testing/hal-endpoint-service.stub';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { ClarinLicenseInfoComponent } from '../clarin-license-info/clarin-license-info.component';
import { PreviewSectionComponent } from '../simple/field-components/preview-section/preview-section.component';
import { ClarinFilesSectionComponent } from './clarin-files-section.component';

describe('ClarinFilesSectionComponent', () => {
  let component: ClarinFilesSectionComponent;
  let fixture: ComponentFixture<ClarinFilesSectionComponent>;

  let mockRegistryService: any;
  let halService: any;
  let bitstreamDataService: jasmine.SpyObj<BitstreamDataService>;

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
    bitstreamDataService = jasmine.createSpyObj('BitstreamDataService', ['findAllByItemAndBundleName']);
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
    const changeItem = (files: MetadataBitstream[], totalElements: number) => {
      mockRegistryService.getMetadataBitstream.and.returnValue(createSuccessfulRemoteDataObject$(
        buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements, totalPages: 2, currentPage: 1 }), files)));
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
      expect(component.canShowCurlDownload).toBeTrue();

      changeItem([createMetadataBitstream('a.txt', false)], 21);
      expect(component.canShowCurlDownload).toBeFalse();
    });

    it('should put the files of all pages into the curl command', () => {
      const page = (currentPage: number, name: string) => createSuccessfulRemoteDataObject$(buildPaginatedList(
        new PageInfo({ elementsPerPage: 1, totalElements: 2, totalPages: 2, currentPage }),
        [Object.assign(new Bitstream(), { name })]));
      bitstreamDataService.findAllByItemAndBundleName.and.returnValues(page(1, 'first.txt'), page(2, 'second.txt'));
      component.itemHandle = '123456789/20';

      component.openCommandModal('content');

      expect(bitstreamDataService.findAllByItemAndBundleName).toHaveBeenCalledTimes(2);
      expect(component.command).toContain('-o "first.txt"');
      expect(component.command).toContain('-o "second.txt"');
    });

    it('should report an error instead of a command without any file', () => {
      bitstreamDataService.findAllByItemAndBundleName.and.returnValue(createSuccessfulRemoteDataObject$(createPaginatedList([])));

      component.openCommandModal('content');

      expect(component.command).toBeUndefined();
      expect(component.commandFailed).toBeTrue();
    });

    it('should report an error instead of a command without some files', () => {
      const firstPage = createSuccessfulRemoteDataObject$(buildPaginatedList(
        new PageInfo({ elementsPerPage: 1, totalElements: 2, totalPages: 2, currentPage: 1 }),
        [Object.assign(new Bitstream(), { name: 'first.txt' })]));
      bitstreamDataService.findAllByItemAndBundleName.and.returnValues(firstPage, createFailedRemoteDataObject$('error', 500));

      component.openCommandModal('content');

      expect(component.command).toBeUndefined();
      expect(component.commandFailed).toBeTrue();
    });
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
