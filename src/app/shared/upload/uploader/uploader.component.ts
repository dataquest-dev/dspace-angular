import { CommonModule } from '@angular/common';
import { HttpXsrfTokenExtractor } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import uniqueId from 'lodash/uniqueId';
import {
  FileItem,
  FileLikeObject,
  FileUploader,
  FileUploadModule,
} from 'ng2-file-upload';
import { of } from 'rxjs';

import { ConfigurationDataService } from '../../../core/data/configuration-data.service';
import { RemoteData } from '../../../core/data/remote-data';
import { DragService } from '../../../core/drag.service';
import { CookieService } from '../../../core/services/cookie.service';
import { ConfigurationProperty } from '../../../core/shared/configuration-property.model';
import { getFirstCompletedRemoteData } from '../../../core/shared/operators';
import {
  XSRF_COOKIE,
  XSRF_REQUEST_HEADER,
  XSRF_RESPONSE_HEADER,
} from '../../../core/xsrf/xsrf.constants';
import { BtnDisabledDirective } from '../../btn-disabled.directive';
import {
  hasValue,
  isNotEmpty,
  isUndefined,
} from '../../empty.util';
import { LiveRegionService } from '../../live-region/live-region.service';
import { UploaderCompleteEvent } from './uploader-complete-event.model';
import { UploaderError } from './uploader-error.model';
import { UploaderOptions } from './uploader-options.model';
import { UploaderProperties } from './uploader-properties.model';

export const MAX_UPLOAD_FILE_SIZE_CFG_PROPERTY = 'spring.servlet.multipart.max-file-size';

@Component({
  selector: 'ds-uploader',
  templateUrl: 'uploader.component.html',
  styleUrls: ['uploader.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
  encapsulation: ViewEncapsulation.Emulated,
  imports: [
    BtnDisabledDirective,
    CommonModule,
    FileUploadModule,
    TranslateModule,
  ],
})
export class UploaderComponent implements OnInit, AfterViewInit, OnDestroy {

  /**
   * Header key to impersonate a user
   */
  private readonly ON_BEHALF_HEADER = 'X-On-Behalf-Of';

  /**
   * The message to show when drag files on the drop zone
   */
  @Input() dropMsg: string;

  /**
   * The message to show when drag files on the window document
   */
  @Input() dropOverDocumentMsg: string;

  /**
   * The message to show when drag files on the window document
   */
  @Input() enableDragOverDocument: boolean;

  /**
   * The function to call before an upload
   */
  @Input() onBeforeUpload: () => void;

  /**
   * The function to call when the queue changes, with true while it has files. Not an output, because the upload goes on
   * after this component is destroyed.
   */
  @Input() onPendingChange: (pending: boolean) => void;

  /**
   * Configuration for the ng2-file-upload component.
   */
  @Input() uploadFilesOptions: UploaderOptions;

  /**
   * Extra properties to be passed with the form-data of the upload
   */
  @Input() uploadProperties: UploaderProperties;

  /**
   * The aria label to describe what kind of files need to be uploaded
   */
  @Input() ariaLabel: string;

  /**
   * The function to call when upload is completed
   */
  @Output() onCompleteItem: EventEmitter<any> = new EventEmitter<any>();

  /**
   * The function to call when upload is completed, carrying the parsed response together with the
   * client-side file name. Emitted alongside {@link onCompleteItem} so existing consumers are unaffected.
   */
  @Output() onCompleteItemWithFile: EventEmitter<UploaderCompleteEvent> = new EventEmitter<UploaderCompleteEvent>();

  /**
   * The function to call on error occurred
   */
  @Output() onUploadError: EventEmitter<UploaderError> = new EventEmitter<UploaderError>();

  /**
   * The function to call when a file is selected
   */
  @Output() onFileSelected: EventEmitter<any> = new EventEmitter<any>();

  public uploader: FileUploader;
  public uploaderId: string;
  public isOverBaseDropZone = of(false);
  public isOverDocumentDropZone = of(false);

  /**
   * Set of progress values that have been announced to screen readers
   */
  private announcedProgress: Set<number> = new Set();

  /**
   * The uuid of the last progress message announced to screen readers
   * @private
   */
  private lastProgressMessageUuid: string;

  @HostListener('window:dragover', ['$event'])
  onDragOver(event: any) {

    if (this.enableDragOverDocument && this.dragService.isAllowedDragOverPage()) {
      // Only show drop area when dragging files or event is manually triggered
      const hasFiles = event.dataTransfer?.types ? Array.from(event.dataTransfer.types).includes('Files') : true;
      if (!hasFiles) {
        return;
      }
      // Show drop area on the page
      event.preventDefault();
      if ((event.target as any).tagName !== 'HTML') {
        this.isOverDocumentDropZone = of(true);
      }
    }
  }

  constructor(
    private cdr: ChangeDetectorRef,
    private dragService: DragService,
    private tokenExtractor: HttpXsrfTokenExtractor,
    private cookieService: CookieService,
    private liveRegionService: LiveRegionService,
    private configurationService: ConfigurationDataService,
    private translate: TranslateService,
    private destroyRef: DestroyRef,
  ) {
  }

  /**
   * Method provided by Angular. Invoked after the constructor.
   */
  ngOnInit(): void {
    this.uploaderId = 'ds-drag-and-drop-uploader' + uniqueId();
    this.checkConfig(this.uploadFilesOptions);
    this.uploader = new FileUploader({
      url: this.uploadFilesOptions.url,
      authToken: this.uploadFilesOptions.authToken,
      disableMultipart: this.uploadFilesOptions.disableMultipart,
      itemAlias: this.uploadFilesOptions.itemAlias,
      removeAfterUpload: true,
      // Turned on once the size limit is known, see setMaxFileSizeFromConfig.
      autoUpload: false,
      method: this.uploadFilesOptions.method,
      queueLimit: this.uploadFilesOptions.maxFileNumber,
    });
    this.setMaxFileSizeFromConfig();

    if (isUndefined(this.enableDragOverDocument)) {
      this.enableDragOverDocument = false;
    }
    if (isUndefined(this.dropMsg)) {
      this.dropMsg = 'uploader.drag-message';
    }
    if (isUndefined(this.dropOverDocumentMsg)) {
      this.dropOverDocumentMsg = 'uploader.drag-message';
    }
  }

  ngAfterViewInit(): void {
    this.uploader.onAfterAddingAll = ((items) => {
      this.onFileSelected.emit(items);
      this.emitPending();
    });
    if (isUndefined(this.onBeforeUpload)) {
      this.onBeforeUpload = () => {return;};
    }
    this.uploader.onBeforeUploadItem = (item) => {
      if (item.url !== this.uploader.options.url) {
        item.url = this.uploader.options.url;
      }
      // Ensure the current XSRF token is included in every upload request (token may change between items uploaded)
      // Ensure the behalf header is set if impersonating
      this.uploader.options.headers = [
        { name: XSRF_REQUEST_HEADER, value: this.tokenExtractor.getToken() },
      ];
      if (hasValue(this.uploadFilesOptions.impersonatingID)) {
        this.uploader.options.headers.push({ name: this.ON_BEHALF_HEADER, value: this.uploadFilesOptions.impersonatingID });
      }
      this.onBeforeUpload();
      this.isOverDocumentDropZone = of(false);
    };
    if (hasValue(this.uploadProperties)) {
      this.uploader.onBuildItemForm = (item, form) => {
        form.append('properties', JSON.stringify(this.uploadProperties));
      };
    }
    this.uploader.onCompleteItem = (item: any, response: any, status: any, headers: any) => {
      this.emitPending();
      // Check for a changed XSRF token in response & save new token if found (to both cookie & header for next request)
      // NOTE: this is only necessary because ng2-file-upload doesn't use an Http service and therefore never
      // triggers our xsrf.interceptor.ts. See this bug: https://github.com/valor-software/ng2-file-upload/issues/950
      const token = headers[XSRF_RESPONSE_HEADER.toLowerCase()];
      if (isNotEmpty(token)) {
        this.saveXsrfToken(token);
        this.uploader.options.headers = [{ name: XSRF_REQUEST_HEADER, value: this.tokenExtractor.getToken() }];
      }

      if (isNotEmpty(response)) {
        let responsePath;
        try {
          responsePath = JSON.parse(response);
        } catch {
          // An error page of the proxy. An exception here would stop the rest of the queue.
          return;
        }
        this.onCompleteItem.emit(responsePath);
        const fileName = item?.file?.name;
        this.onCompleteItemWithFile.emit(isNotEmpty(fileName) ? { response: responsePath, fileName } : { response: responsePath });
      }
    };
    this.uploader.onErrorItem = (item: any, response: any, status: any, headers: any) => {
      // Check for a changed XSRF token in response & save new token if found (to both cookie & header for next request)
      // NOTE: this is only necessary because ng2-file-upload doesn't use an Http service and therefore never
      // triggers our xsrf.interceptor.ts. See this bug: https://github.com/valor-software/ng2-file-upload/issues/950
      const token = headers[XSRF_RESPONSE_HEADER.toLowerCase()];
      if (isNotEmpty(token)) {
        this.saveXsrfToken(token);
        this.uploader.options.headers = [{ name: XSRF_REQUEST_HEADER, value: this.tokenExtractor.getToken() }];
      }

      this.onUploadError.emit({ item: item, response: response, status: status, headers: headers });
      this.uploader.cancelAll();
    };
    this.uploader.onWhenAddingFileFailed = (item: FileLikeObject, filter: any) => {
      if (filter?.name === 'fileSize') {
        this.emitSizeLimitError(item);
      }
    };
    this.uploader.onProgressAll = () => this.onProgress();
    // Live region service setup
    this.liveRegionService.setMessageTimeOutMs(1500);
    this.liveRegionService.clear();
    this.uploader.onProgressItem = (fileItem: FileItem, progress: any) => {
      this.announceProgress(progress);
      this.onProgress();
    };
  }

  ngOnDestroy(): void {
    // Files that still wait for the size limit will not be sent any more
    if (!this.uploader?.isUploading) {
      this.onPendingChange?.(false);
    }
  }

  /**
   * Announce the progress of the upload to screen readers
   * @param progress
   */
  private announceProgress(progress: any) {
    if (!this.announcedProgress.has(progress)) {
      this.announcedProgress.add(progress);
      const message = progress + '%';
      if (this.lastProgressMessageUuid) {
        this.liveRegionService.clearMessageByUUID(this.lastProgressMessageUuid);
      }
      this.lastProgressMessageUuid = this.liveRegionService.addMessage(message);
    }
  }

  /**
   * Remove all files from the queue. The running upload goes last, otherwise its end would start the next one.
   */
  public cancelAll(): void {
    [...this.uploader.queue].reverse().forEach((item: FileItem) => item.remove());
    this.emitPending();
  }

  private emitPending(): void {
    this.onPendingChange?.(this.uploader.queue.length > 0);
  }

  /**
   * Called when files are dragged on the base drop area.
   */
  public fileOverBase(isOver: boolean): void {
    this.isOverBaseDropZone = of(isOver);
  }

  /**
   * Called when files are dragged on the window document drop area.
   */
  public fileOverDocument(isOver: boolean) {
    if (!isOver) {
      this.isOverDocumentDropZone = of(isOver);
    }
  }

  private onProgress() {
    this.cdr.detectChanges();
  }

  /**
   * Ensure options passed contains the required properties.
   *
   * @param fileUploadOptions
   *    The upload-files options object.
   */
  private checkConfig(fileUploadOptions: any) {
    const required = ['url', 'authToken', 'disableMultipart', 'itemAlias'];
    const missing = required.filter((prop) => {
      return !((prop in fileUploadOptions) && fileUploadOptions[prop] !== '');
    });
    if (0 < missing.length) {
      throw new Error('UploadFiles: Argument is missing the following required properties: ' + missing.join(', '));
    }
  }

  /**
   * Save XSRF token found in response. This is a temporary copy of the method in xsrf.interceptor.ts
   * It can be removed once ng2-file-upload supports interceptors (see https://github.com/valor-software/ng2-file-upload/issues/950),
   * or we switch to a new upload library (see https://github.com/DSpace/dspace-angular/issues/820)
   * @param token token found
   */
  private saveXsrfToken(token: string) {
    // Save token value as a *new* value of our client-side XSRF-TOKEN cookie.
    // This is the cookie that is parsed by Angular's tokenExtractor(),
    // which we will send back in the X-XSRF-TOKEN header per Angular best practices.
    this.cookieService.remove(XSRF_COOKIE);
    this.cookieService.set(XSRF_COOKIE, token);
  }

  /**
   * Use the backend multipart limit as the uploader's max file size, so a too large file is refused before it is sent.
   * Auto upload starts only after that, and files added in the meantime are checked first.
   */
  private setMaxFileSizeFromConfig(): void {
    this.configurationService.findByPropertyName(MAX_UPLOAD_FILE_SIZE_CFG_PROPERTY).pipe(
      getFirstCompletedRemoteData(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((propertyRD: RemoteData<ConfigurationProperty>) => {
      const maxFileSize = propertyRD.hasSucceeded ? this.dataSizeToBytes(propertyRD.payload.values[0]) : undefined;
      this.uploader.options.maxFileSize = maxFileSize;
      this.uploader.options.autoUpload = this.uploadFilesOptions.autoUpload;
      this.uploader.setOptions(this.uploader.options);
      this.uploader.queue
        .filter((item: FileItem) => hasValue(maxFileSize) && item.file.size > maxFileSize)
        .forEach((item: FileItem) => {
          item.remove();
          this.emitSizeLimitError(item.file);
        });
      this.emitPending();
      if (this.uploader.autoUpload) {
        this.uploader.uploadAll();
      }
    });
  }

  private emitSizeLimitError(item: FileLikeObject): void {
    this.onUploadError.emit({
      item: item,
      response: this.translate.instant('submission.sections.upload.upload-failed.size-limit-exceeded'),
      status: 400,
      headers: {},
    });
  }

  /**
   * Convert a Spring data size like `4GB` or `512MB` to bytes; a bare number is bytes.
   * Returns undefined for anything else, e.g. `-1`, which means no limit.
   */
  private dataSizeToBytes(size: string): number {
    const match = /^(\d+)\s*([KMGT]?B)?$/i.exec(size?.trim() ?? '');
    if (!match) {
      return undefined;
    }
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    return parseInt(match[1], 10) * Math.pow(1024, units.indexOf((match[2] ?? 'B').toUpperCase()));
  }

}
