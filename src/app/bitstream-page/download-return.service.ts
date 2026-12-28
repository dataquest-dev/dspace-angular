import { Location } from '@angular/common';
import {
  inject,
  Injectable,
} from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
} from '@angular/router';
import {
  Observable,
  of,
} from 'rxjs';
import {
  first,
  switchMap,
  take,
} from 'rxjs/operators';

import { HardRedirectService } from '../core/services/hard-redirect.service';
import { NativeWindowService } from '../core/services/window.service';
import { Item } from '../core/shared/item.model';
import { getItemPageRoute } from '../item-page/item-page-routing-paths';
import {
  hasValue,
  isEmpty,
} from '../shared/empty.util';

/**
 * Returns the user from a download page to the page where the download was started.
 */
@Injectable({ providedIn: 'root' })
export class DownloadReturnService {

  private location = inject(Location);
  private router = inject(Router);
  private hardRedirectService = inject(HardRedirectService);
  private _window = inject(NativeWindowService);

  private wentBack = false;

  /**
   * Goes back to the previous page, or to the item when the download page was opened directly.
   * Emits when the file may be opened.
   */
  leaveDownloadPage(item$: Observable<Item>): Observable<unknown> {
    this.wentBack = hasValue(this.getNavigation()?.previousNavigation);
    if (this.wentBack) {
      this.location.back();
      return this.router.events.pipe(
        first((event) => event instanceof NavigationEnd || event instanceof NavigationCancel ||
          event instanceof NavigationError || event instanceof NavigationSkipped),
      );
    }
    return this.openItem(item$);
  }

  /**
   * Shows the item in place of the download page.
   */
  openItem(item$: Observable<Item>): Observable<unknown> {
    return item$.pipe(
      take(1),
      switchMap((item: Item) => isEmpty(item) ? of(false) :
        this.router.navigateByUrl(getItemPageRoute(item), { replaceUrl: true })),
    );
  }

  /**
   * Whether the user came to the download page with Back or Forward of the browser.
   */
  isOpenedFromHistory(): boolean {
    const navigation = this.getNavigation();
    if (hasValue(navigation?.previousNavigation)) {
      return navigation.trigger === 'popstate';
    }
    const [pageLoad] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return pageLoad?.type === 'back_forward';
  }

  /**
   * Opens the file. When the browser displays it, Back returns to the page before it.
   */
  openFile(url: string) {
    if (this.wentBack) {
      this._window.nativeWindow.location.href = url;
    } else {
      this.hardRedirectService.redirect(url);
    }
  }

  private getNavigation() {
    return this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation;
  }
}
