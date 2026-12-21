import {
  CommonModule,
  isPlatformServer,
} from '@angular/common';
import {
  Component,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  SimpleChanges,
} from '@angular/core';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  BehaviorSubject,
  concatMap,
  EMPTY,
  expand,
  last,
  map,
  Observable,
  of,
  reduce,
  Subscription,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';

import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { BundleDataService } from '../../core/data/bundle-data.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { MAX_PAGE_SIZE } from '../../core/data/find-list-options.model';
import { PaginatedList } from '../../core/data/paginated-list.model';
import { RemoteData } from '../../core/data/remote-data';
import { MetadataBitstream } from '../../core/metadata/metadata-bitstream.model';
import { RegistryService } from '../../core/registry/registry.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { Bundle } from '../../core/shared/bundle.model';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import {
  getAllSucceededRemoteDataPayload,
  getFirstCompletedRemoteData,
  getFirstSucceededRemoteDataPayload,
} from '../../core/shared/operators';
import { BtnDisabledDirective } from '../../shared/btn-disabled.directive';
import { ErrorComponent } from '../../shared/error/error.component';
import { ThemedLoadingComponent } from '../../shared/loading/themed-loading.component';
import { FileSizePipe } from '../../shared/utils/file-size-pipe';
import { ClarinLicenseInfoComponent } from '../clarin-license-info/clarin-license-info.component';
import { getItemPageRoute } from '../item-page-routing-paths';
import {
  FILES_PER_PAGE,
  PreviewSectionComponent,
} from '../simple/field-components/preview-section/preview-section.component';

/** Payload of the first completed response, or an error when the request failed. */
const getPayloadOrFail = <T>() => (source: Observable<RemoteData<T>>): Observable<T> => source.pipe(
  getFirstCompletedRemoteData(),
  map((rd: RemoteData<T>) => {
    if (rd.hasFailed) {
      throw new Error(rd.errorMessage);
    }
    return rd.payload;
  }),
);

@Component({
  selector: 'ds-clarin-files-section',

  imports: [
    BtnDisabledDirective,
    ClarinLicenseInfoComponent,
    CommonModule,
    ErrorComponent,
    FileSizePipe,
    PreviewSectionComponent,
    ThemedLoadingComponent,
    TranslateModule,
  ],
  templateUrl: './clarin-files-section.component.html',
  styleUrls: ['./clarin-files-section.component.scss'],
})
export class ClarinFilesSectionComponent implements OnInit, OnChanges, OnDestroy {

  /**
   * The item to display files for
   */
  @Input() item: Item;

  /**
   * handle of the current item
   */
  @Input() itemHandle: string;

  canShowCurlDownload: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  /**
   * Whether the command was recently copied to clipboard
   */
  commandCopied = false;

  /**
   * command for the download command feature
   */
  command: string;

  /**
   * Whether the file names for the command could not be loaded
   */
  commandFailed = false;

  /**
   * determine to show download all zip button or not
   */
  canDownloadAllFiles = false;

  /**
   * total size of list of files uploaded by users to this item
   */
  totalFileSizes: BehaviorSubject<number> = new BehaviorSubject<number>(-1);

  /**
   * number of files uploaded by users to this item
   */
  filesCount: BehaviorSubject<number> = new BehaviorSubject<number>(0);

  /**
   * min file size to show `Download all ZIP` button, this value is loaded from the configuration property
   * `download.all.alert.min.file.size`
   */
  downloadZipMinFileSize: BehaviorSubject<number> = new BehaviorSubject<number>(-1);

  /**
   * max file size to show `Download all ZIP` button, this value is loaded from the configuration property
   * `download.all.limit.max.file.size`
   */
  downloadZipMaxFileSize: BehaviorSubject<number> = new BehaviorSubject<number>(-1);

  /**
   * min count of files to show `Download all ZIP` button, this value is loaded from the configuration property
   * `download.all.limit.min.file.count`
   */
  downloadZipMinFileCount: BehaviorSubject<number> = new BehaviorSubject<number>(-1);

  private currentItemHandle: string;
  private filesSubscription?: Subscription;


  constructor(protected registryService: RegistryService,
              protected router: Router,
              protected halService: HALEndpointService,
              protected configurationService: ConfigurationDataService,
              protected modalService: NgbModal,
              protected bitstreamDataService: BitstreamDataService,
              protected bundleDataService: BundleDataService,
              @Inject(PLATFORM_ID) protected platformId: any) {
  }

  ngOnInit(): void {
    this.loadDownloadZipConfigProperties();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.item || changes.itemHandle) {
      this.refreshFromInputs(true);
    }
  }

  ngOnDestroy(): void {
    this.filesSubscription?.unsubscribe();
  }

  /**
   * Open the window with the curl command and load the file names for it.
   * @param content the template of the window
   */
  openCommandModal(content: any) {
    this.commandCopied = false;
    this.command = undefined;
    this.commandFailed = false;
    const modal = this.modalService.open(content, { size: 'lg', centered: true, ariaLabelledBy: 'commandModalTitle' });
    this.getAllFileNames().pipe(takeUntil(modal.hidden)).subscribe({
      next: (fileNames) => fileNames.length > 0 ? this.generateCurlCommand(fileNames) : this.commandFailed = true,
      error: () => this.commandFailed = true,
    });
  }

  copyCommand() {
    navigator.clipboard.writeText(this.command).then(() => {
      this.commandCopied = true;
      setTimeout(() => this.commandCopied = false, 2000);
    }).catch(() => {
      // Fallback: clipboard API may be unavailable (non-HTTPS, denied permissions)
      this.commandCopied = false;
    });
  }

  downloadFiles() {
    void this.router.navigate([getItemPageRoute(this.item), 'download', 'zip']);
  }

  /**
   * Names of the files in all ORIGINAL bundles. They are loaded without the previews, and only when the command is opened,
   * because an item can have hundreds of files. Fails when any page fails, a command without some files is wrong.
   */
  private getAllFileNames(): Observable<string[]> {
    const getBundlePage = (currentPage: number): Observable<PaginatedList<Bundle>> => this.bundleDataService
      .findAllByItem(this.item, { currentPage, elementsPerPage: MAX_PAGE_SIZE })
      .pipe(getPayloadOrFail());
    const getPage = (bundle: Bundle, currentPage: number): Observable<PaginatedList<Bitstream>> => this.bitstreamDataService
      .findAllByBundle(bundle, { currentPage, elementsPerPage: MAX_PAGE_SIZE })
      .pipe(getPayloadOrFail());

    // An entry removed between two requests shifts another one to a page that was already read.
    const failOnChangedTotal = <T>(previous: PaginatedList<T>) => tap((next: PaginatedList<T>) => {
      if (next.totalElements !== previous.totalElements) {
        throw new Error('The files of the item changed while they were read');
      }
    });

    return getBundlePage(1).pipe(
      expand((bundles) => bundles.currentPage < bundles.totalPages
        ? getBundlePage(bundles.currentPage + 1).pipe(failOnChangedTotal(bundles)) : EMPTY),
      reduce((bundles, page) => [...bundles, ...page.page], [] as Bundle[]),
      concatMap((bundles) => bundles.filter((bundle) => bundle.name === 'ORIGINAL')),
      concatMap((bundle) => getPage(bundle, 1).pipe(
        expand((files) => files.currentPage < files.totalPages
          ? getPage(bundle, files.currentPage + 1).pipe(failOnChangedTotal(files)) : EMPTY),
      )),
      reduce((names, files) => [...names, ...files.page.map((file) => file.name)], []),
    );
  }

  /**
   * Create the curl command that downloads the given files of this item.
   * @param fileNames names of the files
   */
  generateCurlCommand(fileNames: string[]) {
    // Generate curl command with -o "filename" "url" pairs for each file.
    // Each file needs its own -o + URL pair because curl URL globbing ({})
    // does NOT support per-file -o flags (multiple -o with {} results in
    // "Got more output options than URLs" and only the first file is saved).
    // Using -o lets the shell pass the real filename (including UTF-8) directly.
    const baseUrl = `${this.halService.getRootHref()}/core/bitstreams/handle/${this.itemHandle}`;
    const parts = fileNames.map(name => {
      const encodedName = encodeURIComponent(name)
        .replace(/[()]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
      const safeName = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`');
      return `-o "${safeName}" "${baseUrl}?filename=${encodedName}"`;
    });
    this.command = `curl ${parts.join(' ')}`;
  }

  loadDownloadZipConfigProperties() {
    this.configurationService.findByPropertyName('download.all.limit.min.file.count')
      .pipe(
        getFirstSucceededRemoteDataPayload(),
      )
      .subscribe((config) => {
        this.downloadZipMinFileCount.next(Number(config.values[0]));
      });

    this.configurationService.findByPropertyName('download.all.limit.max.file.size')
      .pipe(
        getFirstSucceededRemoteDataPayload(),
      )
      .subscribe((config) => {
        this.downloadZipMaxFileSize.next(Number(config.values[0]));
      });

    this.configurationService.findByPropertyName('download.all.alert.min.file.size')
      .pipe(
        getFirstSucceededRemoteDataPayload(),
      )
      .subscribe((config) => {
        this.downloadZipMinFileSize.next(Number(config.values[0]));
      });
  }

  private refreshFromInputs(force = false): void {
    if (this.item) {
      this.totalFileSizes.next(Number(this.item.firstMetadataValue('local.files.size')));
    }

    const handle = this.itemHandle || this.item?.handle;
    if (!handle) {
      return;
    }

    if (!force && handle === this.currentItemHandle) {
      return;
    }

    this.currentItemHandle = handle;
    this.filesCount.next(0);
    this.canShowCurlDownload.next(false);
    this.filesSubscription?.unsubscribe();
    const getFiles = (currentPage: number) => this.registryService
      .getMetadataBitstream(handle, 'ORIGINAL', { currentPage, elementsPerPage: FILES_PER_PAGE });
    const canPreviewAny = (files: PaginatedList<MetadataBitstream>) => files.page.some((file) => file.canPreview);

    this.filesSubscription = getFiles(1).pipe(
      getAllSucceededRemoteDataPayload(),
      tap((files) => this.filesCount.next(files.totalElements)),
      // The files of the first page can all be restricted while another file is not. The other pages are loaded one by one
      // and only in the browser, because it takes long for an item with hundreds of files.
      switchMap((firstFiles) => of(firstFiles).pipe(
        expand((files) => canPreviewAny(files) || files.currentPage >= files.totalPages || isPlatformServer(this.platformId) ? EMPTY :
          getFiles(files.currentPage + 1).pipe(getFirstSucceededRemoteDataPayload())),
        last(),
      )),
    ).subscribe((files) => this.canShowCurlDownload.next(canPreviewAny(files)));
  }
}
