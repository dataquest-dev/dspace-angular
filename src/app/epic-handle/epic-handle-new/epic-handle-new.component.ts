import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import { finalize } from 'rxjs/operators';
import { EpicHandleDataService } from 'src/app/core/data/epic-handle-data.service';
import { RemoteData } from 'src/app/core/data/remote-data';
import { EpicHandle } from 'src/app/core/epicHandle/models/epic-handle.model';
import { getFirstCompletedRemoteData } from 'src/app/core/shared/operators';
import { NotificationsService } from 'src/app/shared/notifications/notifications.service';

import { BtnDisabledDirective } from '../../shared/btn-disabled.directive';
import {
  EPIC_HANDLE_TABLE_EDIT_HANDLE_PATH,
  getEpicHandleTableModulePath,
} from '../epic-handle-routing-paths';

@Component({
  imports: [
    BtnDisabledDirective,
    FormsModule,
    TranslateModule,
  ],
  selector: 'ds-epic-handle-new',
  templateUrl: './epic-handle-new.component.html',
  styleUrls: ['./epic-handle-new.component.scss'],
})
export class EpicHandleNewComponent implements OnInit {
  url: string;
  suffix: string;
  subPrefix: string;
  subSuffix: string;
  prefix: string;
  isLoading = false;
  existingHandle: EpicHandle;
  currentPage: number;

  constructor(private notificationService: NotificationsService,
    private route: ActivatedRoute,
    private router: Router,
    private translateService: TranslateService,
    private epicHandleService: EpicHandleDataService,
    private cdr: ChangeDetectorRef,
  ) { }
  ngOnInit(): void {
    const params = this.route.snapshot.queryParams || {};
    this.currentPage = params.currentPage;
    this.prefix = params.prefix;
    if (!this.prefix) {
      this.router.navigate(['/epic-handle-table/prefix']);
      return;
    }
  }

  onClickSubmit(value: any) {
    if (!value.url || value.url.trim() === '') {
      this.notificationService.error(
        this.translateService.instant('epic-handle-table.new-handle.notify.error.url-required'),
        this.translateService.instant('epic-handle-table.new-handle.notify.error'),
      );
      return;
    }

    this.isLoading = true;

    this.existingHandle = null;

    const url = value.url.trim();
    const suffix = value.suffix?.trim();
    const response$ = suffix
      ? this.epicHandleService.createWithSuffix(this.prefix, suffix, url)
      : this.epicHandleService.create(this.prefix, url, value.subPrefix?.trim(), value.subSuffix?.trim());

    response$.pipe(getFirstCompletedRemoteData())
      .subscribe((handleResponse: RemoteData<EpicHandle>) => {
        if (suffix && handleResponse?.statusCode === 422) {
          this.showExistingHandle(suffix);
          return;
        }
        this.isLoading = false;
        this.cdr.markForCheck();
        if (handleResponse?.hasSucceeded) {
          this.notificationService.success('', this.translateService.instant('epic-handle-table.new-handle.notify.successful'));
          this.redirectBack();
        } else {
          this.showError(handleResponse?.errorMessage);
        }
      }, () => {
        this.isLoading = false;
        this.cdr.markForCheck();
        this.showError();
      });
  }

  /**
   * Load the handle that has the chosen suffix and offer its edit page. The form stays locked until the URL is known.
   * The server answers with 404 when the handle has no URL. After any other error the handle is not offered,
   * because the edit page would show an empty URL.
   */
  private showExistingHandle(suffix: string) {
    const id = `${this.prefix}/${suffix}`;
    this.epicHandleService.findByPrefixAndSuffix(this.prefix, suffix).pipe(
      finalize(() => {
        this.isLoading = false;
        this.cdr.markForCheck();
      }),
    ).subscribe({
      next: (handle: EpicHandle) => this.existingHandle = handle,
      error: (error: unknown) => {
        const response = error as HttpErrorResponse;
        if (response.status === 404) {
          this.existingHandle = Object.assign(new EpicHandle(), { id });
        } else {
          this.notificationService.error(this.translateService.instant('epic-handle-table.new-handle.exists', { handle: id }), response.error?.message);
        }
      },
    });
  }

  private showError(message?: string) {
    this.notificationService.error('', message || this.translateService.instant('epic-handle-table.new-handle.notify.error'));
  }

  /**
   * Open the edit page of the handle that already exists
   */
  editExistingHandle() {
    this.router.navigate([getEpicHandleTableModulePath(), EPIC_HANDLE_TABLE_EDIT_HANDLE_PATH], {
      queryParams: { id: this.existingHandle.id, url: this.existingHandle.url, prefix: this.prefix },
    });
  }

  redirectBack() {
    const queryParams = this.prefix ? { prefix: this.prefix } : {};
    this.router.navigate([getEpicHandleTableModulePath()], { queryParams });
  }

  onCancel() {
    this.redirectBack();
  }

  get hasSuffix(): boolean {
    return !!this.suffix?.trim();
  }

  get hasSubPrefix(): boolean {
    return !!this.subPrefix?.trim();
  }

  get hasSubSuffix(): boolean {
    return !!this.subSuffix?.trim();
  }

  get isSuffixDisabled(): boolean {
    return this.isLoading || this.hasSubPrefix || this.hasSubSuffix;
  }

  get isSubValuesDisabled(): boolean {
    return this.isLoading || this.hasSuffix;
  }
}
