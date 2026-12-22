import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
} from '@angular/core';
import { NgbPagination } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  BehaviorSubject,
  Subscription,
} from 'rxjs';
import { MetadataBitstream } from 'src/app/core/metadata/metadata-bitstream.model';
import { RegistryService } from 'src/app/core/registry/registry.service';
import { Item } from 'src/app/core/shared/item.model';
import {
  getAllCompletedRemoteData,
  getFirstCompletedRemoteData,
} from 'src/app/core/shared/operators';

import { ConfigurationDataService } from '../../../../core/data/configuration-data.service';
import { PaginatedList } from '../../../../core/data/paginated-list.model';
import { RemoteData } from '../../../../core/data/remote-data';
import { ErrorComponent } from '../../../../shared/error/error.component';
import { FileDescriptionComponent } from './file-description/file-description.component';

/** How many files of an item are requested from the server at once. */
export const FILES_PER_PAGE = 20;

@Component({
  selector: 'ds-preview-section',
  imports: [
    CommonModule,
    ErrorComponent,
    FileDescriptionComponent,
    NgbPagination,
    TranslateModule,
  ],
  templateUrl: './preview-section.component.html',
  styleUrls: ['./preview-section.component.scss'],
})
export class PreviewSectionComponent implements OnInit, OnChanges, OnDestroy {
  @Input() item: Item;

  listOfFiles: BehaviorSubject<MetadataBitstream[]> = new BehaviorSubject<MetadataBitstream[]>([] as any);
  emailToContact: string;
  /** The loading text waits for the help desk address, so that it never ends without it. */
  helpDeskLoaded = false;
  hasNoFiles: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(true);
  /** number of files on all pages */
  filesCount = 0;
  loadFailed = false;
  currentPage = 1;
  readonly filesPerPage = FILES_PER_PAGE;

  private currentItemHandle: string;
  private filesSubscription?: Subscription;
  private configSubscription?: Subscription;

  constructor(protected registryService: RegistryService,
              private configService: ConfigurationDataService,
              private elementRef: ElementRef<HTMLElement>,
              private changeDetector: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.configSubscription = this.configService.findByPropertyName('lr.help.mail')
      ?.pipe(getFirstCompletedRemoteData())
      .subscribe(remoteData => {
        this.emailToContact = remoteData.payload?.values?.[0];
        this.helpDeskLoaded = true;
        // the item page has the OnPush strategy, so the response alone does not refresh the loader
        this.changeDetector.markForCheck();
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.item) {
      this.refreshFiles(true);
    }
  }

  ngOnDestroy(): void {
    this.filesSubscription?.unsubscribe();
    this.configSubscription?.unsubscribe();
  }

  /** Load the given page of files and scroll to the start of the list. */
  changePage(page: number): void {
    this.loadPage(page);
    this.elementRef.nativeElement.scrollIntoView();
  }

  private refreshFiles(force = false): void {
    const handle = this.item?.handle;
    if (!handle) {
      return;
    }

    if (!force && handle === this.currentItemHandle) {
      return;
    }

    this.currentItemHandle = handle;
    this.filesCount = 0;
    this.loadPage(1);
  }

  /** The page is not kept in the URL, because every change of the URL renders the whole item page again. */
  private loadPage(page: number, useCachedVersion = true): void {
    this.currentPage = page;
    this.listOfFiles.next(null);
    this.filesSubscription?.unsubscribe();
    // Owned before subscribing: a synchronous fallback below closes this parent, which then releases the request.
    this.filesSubscription = new Subscription();
    this.filesSubscription.add(this.registryService
      .getMetadataBitstream(this.currentItemHandle, 'ORIGINAL', { currentPage: page, elementsPerPage: FILES_PER_PAGE }, useCachedVersion)
      .pipe(getAllCompletedRemoteData())
      .subscribe((filesRD: RemoteData<PaginatedList<MetadataBitstream>>) => {
        const files = filesRD.payload?.page ?? [];
        if (filesRD.hasSucceeded && files.length === 0 && page > 1) {
          // the files of this page were removed in the meantime
          this.loadPage(1, false);
          return;
        }
        this.loadFailed = filesRD.hasFailed;
        if (filesRD.hasSucceeded) {
          this.filesCount = filesRD.payload?.totalElements ?? 0;
        }
        this.hasNoFiles.next(filesRD.hasSucceeded && files.length === 0);
        this.listOfFiles.next(files);
      }));
  }
}
