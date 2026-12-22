/* eslint-disable max-classes-per-file */
import {
  ChangeDetectionStrategy,
  Component,
  Input,
  SimpleChange,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import {
  TranslateLoader,
  TranslateModule,
} from '@ngx-translate/core';
import {
  BehaviorSubject,
  Subject,
} from 'rxjs';
import { MetadataBitstream } from 'src/app/core/metadata/metadata-bitstream.model';
import { RegistryService } from 'src/app/core/registry/registry.service';
import { HALLink } from 'src/app/core/shared/hal-link.model';
import { Item } from 'src/app/core/shared/item.model';
import { ResourceType } from 'src/app/core/shared/resource-type';

import { ConfigurationDataService } from '../../../../core/data/configuration-data.service';
import { buildPaginatedList } from '../../../../core/data/paginated-list.model';
import { RemoteData } from '../../../../core/data/remote-data';
import { ConfigurationProperty } from '../../../../core/shared/configuration-property.model';
import { PageInfo } from '../../../../core/shared/page-info.model';
import { TranslateLoaderMock } from '../../../../shared/mocks/translate-loader.mock';
import {
  createFailedRemoteDataObject,
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../../shared/remote-data.utils';
import { FileDescriptionComponent } from './file-description/file-description.component';
import { PreviewSectionComponent } from './preview-section.component';

describe('PreviewSectionComponent', () => {
  let component: PreviewSectionComponent;
  let fixture: ComponentFixture<PreviewSectionComponent>;
  let mockRegistryService: any;
  let mockConfigService: any;
  let metadatabitstream: MetadataBitstream;

  beforeEach(async () => {
    mockConfigService = jasmine.createSpyObj(['findByPropertyName']);
    mockConfigService.findByPropertyName.and.returnValue(createSuccessfulRemoteDataObject$(helpDesk('help@example.com')));
    mockRegistryService = jasmine.createSpyObj('RegistryService', [
      'getMetadataBitstream',
    ]);

    await TestBed.configureTestingModule({
      imports: [
        NoopAnimationsModule,
        TranslateModule.forRoot({
          loader: {
            provide: TranslateLoader,
            useClass: TranslateLoaderMock,
          },
        }),
        PreviewSectionComponent,
      ],
      providers: [
        { provide: RegistryService, useValue: mockRegistryService },
        { provide: ConfigurationDataService, useValue: mockConfigService }],
    })
      .overrideComponent(PreviewSectionComponent, {
        remove: { imports: [FileDescriptionComponent] },
        add: { imports: [MockFileDescriptionComponent] },
      })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PreviewSectionComponent);
    component = fixture.componentInstance;

    // Set up the mock service's getMetadataBitstream method to return a simple stream
    metadatabitstream = new MetadataBitstream();
    metadatabitstream.id = '5974f1cf-f2ef-4e4c-8f6d-85ad6c52efde';
    metadatabitstream.name = 'test';
    metadatabitstream.description = 'test';
    metadatabitstream.fileSize = 1024;
    metadatabitstream.checksum = 'abc';
    metadatabitstream.type = new ResourceType('item');
    metadatabitstream.fileInfo = [];
    metadatabitstream.format = 'text';
    metadatabitstream.canPreview = false;
    metadatabitstream._links = {
      self: new HALLink(),
      schema: new HALLink(),
    };

    metadatabitstream._links.self.href = '';
    metadatabitstream._links.schema.href = '';
    mockRegistryService.getMetadataBitstream.and.returnValue(createSuccessfulRemoteDataObject$(getFiles(21)));

    component.item = new Item();
    component.item.handle = '12345';

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const helpDesk = (...values: string[]) => Object.assign(new ConfigurationProperty(), { name: 'lr.help.mail', values });

  const getFiles = (totalElements: number) =>
    buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements, totalPages: 2, currentPage: 1 }), [metadatabitstream]);

  const changeItem = () => {
    component.ngOnChanges({
      item: new SimpleChange(undefined, component.item, true),
    });
    fixture.detectChanges();
  };

  it('should load the first page of files on item input change', () => {
    changeItem();

    expect(mockRegistryService.getMetadataBitstream)
      .toHaveBeenCalledWith('12345', 'ORIGINAL', { currentPage: 1, elementsPerPage: 20 }, true);
    expect(component.listOfFiles.value).toEqual([metadatabitstream]);
    const pagination: NgbPagination = fixture.debugElement.query(By.directive(NgbPagination)).componentInstance;
    expect(pagination.collectionSize).toBe(21);
  });

  it('should show that files are loading, not that there are none, until the next page arrives', () => {
    changeItem();
    const nextPage = new Subject<RemoteData<any>>();
    mockRegistryService.getMetadataBitstream.and.returnValue(nextPage);

    fixture.debugElement.query(By.directive(NgbPagination)).triggerEventHandler('pageChange', 2);
    fixture.detectChanges();

    expect(mockRegistryService.getMetadataBitstream)
      .toHaveBeenCalledWith('12345', 'ORIGINAL', { currentPage: 2, elementsPerPage: 20 }, true);
    expect(fixture.nativeElement.textContent).toContain('item.preview.loading-files');
    expect(fixture.nativeElement.textContent).not.toContain('item.view.box.no-files.message');

    nextPage.next(createSuccessfulRemoteDataObject(getFiles(21)));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('item.preview.loading-files');
    expect(fixture.debugElement.query(By.directive(MockFileDescriptionComponent))).not.toBeNull();
  });

  it('should show the loading text only together with the help desk address', () => {
    const helpDeskRD = new Subject<RemoteData<ConfigurationProperty>>();
    mockConfigService.findByPropertyName.and.returnValue(helpDeskRD);
    mockRegistryService.getMetadataBitstream.and.returnValue(new Subject<RemoteData<any>>());
    const host = TestBed.createComponent(OnPushHostComponent);
    host.detectChanges();

    expect(host.nativeElement.querySelector('.spinner-border')).not.toBeNull();
    expect(host.nativeElement.textContent).not.toContain('item.preview.loading-files');

    helpDeskRD.next(createSuccessfulRemoteDataObject(helpDesk('help@example.com')));
    host.detectChanges();

    expect(host.nativeElement.textContent).toContain('item.preview.loading-files');
    expect(host.nativeElement.querySelector('a.email-text').getAttribute('href')).toBe('mailto:help@example.com');
  });

  it('should show the loading text without an address until an answer has one', () => {
    const helpDeskRD = new BehaviorSubject<RemoteData<ConfigurationProperty>>(createFailedRemoteDataObject('Not found', 404));
    mockConfigService.findByPropertyName.and.returnValue(helpDeskRD);
    mockRegistryService.getMetadataBitstream.and.returnValue(new Subject<RemoteData<any>>());
    const host = TestBed.createComponent(OnPushHostComponent);
    host.detectChanges();

    expect(host.nativeElement.textContent).toContain('item.preview.loading-files');
    expect(host.nativeElement.querySelector('a.email-text')).toBeNull();

    helpDeskRD.next(createSuccessfulRemoteDataObject(helpDesk('help@example.com')));
    host.detectChanges();

    expect(host.nativeElement.querySelector('a.email-text').getAttribute('href')).toBe('mailto:help@example.com');
  });

  it('should show no pagination when all files fit on one page', () => {
    mockRegistryService.getMetadataBitstream.and.returnValue(createSuccessfulRemoteDataObject$(getFiles(20)));

    changeItem();

    expect(fixture.debugElement.query(By.directive(NgbPagination))).toBeNull();
  });

  it('should show an error and keep the pagination when a page fails to load', () => {
    changeItem();
    mockRegistryService.getMetadataBitstream.and.returnValue(createFailedRemoteDataObject$('error', 500));

    fixture.debugElement.query(By.directive(NgbPagination)).triggerEventHandler('pageChange', 2);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('error.bitstream');
    expect(fixture.nativeElement.textContent).not.toContain('item.preview.loading-files');
    expect(fixture.nativeElement.textContent).not.toContain('item.view.box.no-files.message');
    expect(fixture.debugElement.query(By.directive(NgbPagination))).not.toBeNull();
  });

  it('should go back to the first page when the files of the page were removed', () => {
    changeItem();
    const removed = createSuccessfulRemoteDataObject$(
      buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements: 20, totalPages: 1, currentPage: 2 }), []));
    mockRegistryService.getMetadataBitstream.and.returnValues(removed, createSuccessfulRemoteDataObject$(getFiles(20)));

    fixture.debugElement.query(By.directive(NgbPagination)).triggerEventHandler('pageChange', 2);
    fixture.detectChanges();

    expect(component.currentPage).toBe(1);
    expect(component.listOfFiles.value).toEqual([metadatabitstream]);
    expect(mockRegistryService.getMetadataBitstream.calls.mostRecent().args[3]).toBeFalse();
  });

  it('should cancel the page-1 request of the empty-page fallback on destroy', () => {
    changeItem();
    const pageTwo = new BehaviorSubject(createSuccessfulRemoteDataObject(
      buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements: 20, totalPages: 1, currentPage: 2 }), [])));
    const pageOne = new Subject<RemoteData<any>>();
    mockRegistryService.getMetadataBitstream.and.returnValues(pageTwo, pageOne);

    component.changePage(2);

    expect(pageTwo.observed).toBeFalse();
    expect(pageOne.observed).toBeTrue();
    expect(mockRegistryService.getMetadataBitstream)
      .toHaveBeenCalledWith('12345', 'ORIGINAL', { currentPage: 1, elementsPerPage: 20 }, false);

    component.ngOnDestroy();

    expect(pageOne.observed).toBeFalse();
  });

  it('should say that the item has no files only when there are none', () => {
    mockRegistryService.getMetadataBitstream.and.returnValue(createSuccessfulRemoteDataObject$(
      buildPaginatedList(new PageInfo({ elementsPerPage: 20, totalElements: 0, totalPages: 0, currentPage: 1 }), [])));

    changeItem();

    expect(fixture.nativeElement.textContent).toContain('item.view.box.no-files.message');
  });

  it('should pass the item to each file description', () => {
    component.listOfFiles.next([new MetadataBitstream()]);
    fixture.detectChanges();

    const fileDescription = fixture.debugElement.query(By.directive(MockFileDescriptionComponent));
    expect(fileDescription.componentInstance.item).toBe(component.item);
  });
});

// The item page has the OnPush strategy too
@Component({
  template: '<ds-preview-section [item]="item"></ds-preview-section>',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PreviewSectionComponent,
  ],
})
class OnPushHostComponent {
  item = Object.assign(new Item(), { handle: '12345' });
}

@Component({
  selector: 'ds-file-description',
  template: '',
})
class MockFileDescriptionComponent {
  @Input() fileInput: MetadataBitstream;
  @Input() item: Item;
}
