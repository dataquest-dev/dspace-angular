import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { NgbCollapseModule } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  fromEvent,
  merge,
  Observable,
  of,
  Subscription,
} from 'rxjs';
import {
  distinctUntilChanged,
  switchMap,
  take,
} from 'rxjs/operators';
import { MetadataBitstream } from 'src/app/core/metadata/metadata-bitstream.model';

import { environment } from '../../../../../../environments/environment';
import { getBitstreamRequestACopyRoute } from '../../../../../app-routing-paths';
import { AuthService } from '../../../../../core/auth/auth.service';
import { BitstreamDataService } from '../../../../../core/data/bitstream-data.service';
import { ConfigurationDataService } from '../../../../../core/data/configuration-data.service';
import { AuthorizationDataService } from '../../../../../core/data/feature-authorization/authorization-data.service';
import { FeatureID } from '../../../../../core/data/feature-authorization/feature-id';
import { MetadataBitstreamDataService } from '../../../../../core/data/metadata-bitstream-data.service';
import { RemoteData } from '../../../../../core/data/remote-data';
import { Bitstream } from '../../../../../core/shared/bitstream.model';
import { FileService } from '../../../../../core/shared/file.service';
import { HALEndpointService } from '../../../../../core/shared/hal-endpoint.service';
import { Item } from '../../../../../core/shared/item.model';
import { ItemRequest } from '../../../../../core/shared/item-request.model';
import {
  getFirstCompletedRemoteData,
  getFirstSucceededRemoteData,
} from '../../../../../core/shared/operators';
import { hasValue } from '../../../../../shared/empty.util';
import { FileSizePipe } from '../../../../../shared/utils/file-size-pipe';
import { followLink } from '../../../../../shared/utils/follow-link-config.model';
import { FileTreeViewComponent } from './file-tree-view/file-tree-view.component';

const archiveFormats = [
  'application/zip',
  'application/gzip',
  'application/x-gzip',
  'application/x-tar',
  'application/x-gtar',
  'application/x-xz',
  'application/x-7z-compressed',
];

const allowedPreviewFormats = archiveFormats.concat(['text/plain',  'text/html']);

@Component({
  selector: 'ds-file-description',
  imports: [
    CommonModule,
    FileSizePipe,
    FileTreeViewComponent,
    NgbCollapseModule,
    TranslateModule,
  ],
  templateUrl: './file-description.component.html',
  styleUrls: ['./file-description.component.scss'],
})
export class FileDescriptionComponent implements OnInit, OnDestroy, AfterViewInit {
  MIME_TYPE_IMAGES_PATH = './assets/images/mime/';
  MIME_TYPE_DEFAULT_IMAGE_NAME = 'application-octet-stream.png';

  @Input()
  fileInput: MetadataBitstream;

  /**
   * The item of the file, needed for the request-a-copy route.
   */
  @Input()
  item: Item;

  @ViewChild('videoPreview') videoElement: ElementRef;

  @ViewChild('previewButton') previewButton: ElementRef<HTMLElement>;

  previewCollapsed = true;
  previewLoading = false;
  private htmlRequested = false;
  htmlContent: string;

  emailToContact: string;
  content_url$: Observable<string>;
  content_url: string;
  video_url: string;
  thumbnail_url$: Observable<string>;
  handlers_added = false;
  playPromise: Promise<void>;

  private subscriptions: Subscription = new Subscription();


  constructor(protected halService: HALEndpointService,
              private router: Router,
              private route: ActivatedRoute,
              private bitstreamService: BitstreamDataService,
              private auth: AuthService,
              private authDataService: AuthorizationDataService,
              private fileService: FileService,
              private configService: ConfigurationDataService,
              private metadataBitstreamService: MetadataBitstreamDataService,
              private changeDetector: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.configService.findByPropertyName('lr.help.mail')
      .pipe(getFirstSucceededRemoteData())
      .subscribe(remoteData => {
        this.emailToContact = remoteData?.payload?.values?.[0];
      });
    this.content_url$ = this.bitstreamService.findById(this.fileInput.id, true, false, followLink('thumbnail'))
      .pipe(getFirstCompletedRemoteData(),
        switchMap((remoteData: RemoteData<Bitstream>) => {
          if (remoteData.hasSucceeded) {
            if (remoteData.payload?.thumbnail){
              this.thumbnail_url$ = remoteData.payload?.thumbnail.pipe(
                switchMap((thumbnailRD: RemoteData<Bitstream>) => {
                  if (thumbnailRD.hasSucceeded) {
                    return this.buildUrl(thumbnailRD.payload?._links.content.href);
                  } else {
                    return of('');
                  }
                }),
              );
            } else {
              this.thumbnail_url$ = of('');
            }
            return of(remoteData.payload?._links.content.href);
          }
        },
        ));
    this.content_url$.pipe(take(1)).subscribe((url) => {
      this.content_url = url;
      const accessToken = this.getAccessToken();
      this.video_url = url && accessToken ? `${url}?accessToken=${encodeURIComponent(accessToken)}` : url;
      this.changeDetector.markForCheck();
    });
  }

  ngAfterViewInit() {
    const video = this.videoElement?.nativeElement;

    if (video) {
      const error$ = fromEvent(video, 'error');
      this.subscriptions.add(
        error$.subscribe((event) => {
        //console.log('error', video.error.message);
          if (hasValue(video.src)) {
            this.auth.isAuthenticated().pipe(
              switchMap((isLoggedIn) => {
                if (isLoggedIn) {
                  return this.authDataService.isAuthorized(FeatureID.CanDownload, this.content_url.replace('/content', ''));
                } else {
                  return of(false);
                }
              }),
            ).subscribe((isAuthorized: boolean) => {
              if (isAuthorized) {
                this.add_short_lived_token_handling_to_video_playback(video);
                this.resetSource();
              } else {
                video.src = null;
              }
            });
          }
        }),
      );
    }
  }

  private add_short_lived_token_handling_to_video_playback(video: HTMLVideoElement) {
    if (this.handlers_added) {
      return;
    }

    const seeking$ = fromEvent(video, 'seeking').pipe(
      switchMap((event: Event) => {
        //console.log('seeking');
        return of(video.currentTime);
      }),
      distinctUntilChanged(),
    );
    const stalled$ = fromEvent(video, 'stalled').pipe(
      switchMap((event: Event) => {
        //console.log('stalled');
        return of(video.currentTime);
      }),
      distinctUntilChanged(),
    );
    this.subscriptions.add(
      merge(seeking$, stalled$).subscribe((currentTime) => {
        this.resetSource(currentTime);
      }),
    );

    this.handlers_added = true;

  }

  private resetSource(currentTime?) {
    const video = this.videoElement?.nativeElement;
    //console.log("networkState in resetSource", video.networkState);
    if (this.playPromise) {
      this.playPromise?.then(_ => {
        //playback has started
        // don't want to see The play() request was interrupted by...
        // https://developer.chrome.com/blog/play-request-was-interrupted
        this.updateSource(video, currentTime);
      }).catch(_ => {
        //do nothing
      });
    } else {
      this.updateSource(video, currentTime);
    }
  }

  private updateSource(video, currentTime) {
    //console.log("Updating the src");
    this.buildUrl(this.content_url).subscribe(result => {
      video.src = result;
      if (currentTime) {
        video.currentTime = currentTime;
      }
      this.playPromise = video.play();
    });
  }

  private buildUrl(url: string): Observable<string> {
    return url ? this.fileService.retrieveFileDownloadLink(url) : of(url);
  }

  public downloadFile() {
    const accessToken = this.getAccessToken();
    if (accessToken || !environment.item.bitstream.enableRequestACopyLink || !hasValue(this.item)) {
      this.navigateToDownload(accessToken);
      return;
    }
    this.canOnlyRequestACopy().subscribe((requestACopy: boolean) => {
      if (requestACopy) {
        const route = getBitstreamRequestACopyRoute(this.item, { uuid: this.fileInput.id });
        void this.router.navigate([route.routerLink], { queryParams: route.queryParams });
      } else {
        this.navigateToDownload();
      }
    });
  }

  private navigateToDownload(accessToken?: string) {
    void this.router.navigate(['bitstreams', this.fileInput.id, 'download'], {
      queryParams: accessToken ? { accessToken } : {},
    });
  }

  /**
   * True when the user cannot download the file but may request a copy, as in vanilla's FileDownloadLinkComponent.
   */
  private canOnlyRequestACopy(): Observable<boolean> {
    return this.bitstreamService.getIDHrefObs(this.fileInput.id).pipe(
      switchMap((href: string) => this.authDataService.isAuthorized(FeatureID.CanDownload, href).pipe(
        switchMap((canDownload: boolean) => canDownload
          ? of(false)
          : this.authDataService.isAuthorized(FeatureID.CanRequestACopy, href)),
      )),
      take(1),
    );
  }

  /**
   * The request-a-copy access token of the approved, unexpired request in the route data, when it grants this file.
   * The same rule as vanilla's FileDownloadLinkComponent.
   */
  private getAccessToken(): string {
    const itemRequest: ItemRequest = this.route.snapshot?.data?.itemRequest;
    const grantsFile = itemRequest?.allfiles !== false || itemRequest?.bitstreamId === this.fileInput.id;
    return itemRequest?.acceptRequest && !itemRequest.accessExpired && grantsFile ? itemRequest.accessToken : undefined;
  }

  public togglePreview() {
    this.previewCollapsed = !this.previewCollapsed;
    if (!this.previewCollapsed && this.isHtml() && !this.htmlRequested) {
      this.loadHtmlPreview();
    }
  }

  /**
   * The list of files comes without the content of HTML files, so load it when the user opens the preview.
   */
  private loadHtmlPreview() {
    this.htmlRequested = true;
    this.previewLoading = true;
    this.subscriptions.add(this.metadataBitstreamService.findHtmlPreview(this.fileInput.id).pipe(
      getFirstCompletedRemoteData(),
    ).subscribe((fileRD: RemoteData<MetadataBitstream>) => {
      this.previewLoading = false;
      this.htmlRequested = !fileRD.hasFailed;
      this.htmlContent = fileRD.payload?.fileInfo?.[0]?.content;
      // the item page has the OnPush strategy, so the response alone does not refresh the panel
      this.changeDetector.markForCheck();
    }));
  }

  /**
   * Closes the preview from the control inside the panel. That control is hidden with the panel,
   * so focus goes back to the Preview control instead of falling to the page body.
   */
  public closePreview() {
    this.previewCollapsed = true;
    this.previewButton?.nativeElement.focus();
  }

  public isTxt() {
    return this.fileInput?.format === 'text/plain';
  }

  public isHtml() {
    return this.fileInput?.format === 'text/html';
  }

  public couldPreview() {
    if (this.fileInput.canPreview === false) {
      return false;
    }

    return allowedPreviewFormats.includes(this.fileInput.format);
  }

  handleImageError(event) {
    const imgElement = event.target as HTMLImageElement;
    imgElement.src = this.MIME_TYPE_IMAGES_PATH + this.MIME_TYPE_DEFAULT_IMAGE_NAME;
  }

  isArchive(format: string): boolean {
    return archiveFormats.includes(format);
  }

  hasNoPreview() {
    // this.fileInput.fileInfo.length === 0 means that the file has no preview
    return this.isHtml() ? !this.htmlContent : this.fileInput?.fileInfo?.length === 0;
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
