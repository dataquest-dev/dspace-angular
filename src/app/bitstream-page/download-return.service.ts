import { Location } from '@angular/common';
import {
  ApplicationRef,
  inject,
  Injectable,
  NgZone,
} from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
} from '@angular/router';
import {
  asyncScheduler,
  Observable,
  of,
  queueScheduler,
} from 'rxjs';
import {
  catchError,
  first,
  observeOn,
  switchMap,
  take,
  timeout,
} from 'rxjs/operators';

import { HardRedirectService } from '../core/services/hard-redirect.service';
import { NativeWindowService } from '../core/services/window.service';
import { Item } from '../core/shared/item.model';
import { EnterZoneScheduler } from '../core/utilities/enter-zone.scheduler';
import { LeaveZoneScheduler } from '../core/utilities/leave-zone.scheduler';
import { getEndUserAgreementPath } from '../info/info-routing-paths';
import { getItemPageRoute } from '../item-page/item-page-routing-paths';
import {
  hasValue,
  isEmpty,
} from '../shared/empty.util';

/** The longest time in ms a file waits for the page behind the download page. */
const MAX_PAGE_LOAD_TIME = 5000;

/**
 * Returns the user from a download page to the page where the download was started.
 */
@Injectable({ providedIn: 'root' })
export class DownloadReturnService {

  private location = inject(Location);
  private router = inject(Router);
  private hardRedirectService = inject(HardRedirectService);
  private _window = inject(NativeWindowService);
  private applicationRef = inject(ApplicationRef);
  private zone = inject(NgZone);

  private hasPreviousPage = false;

  /**
   * Goes back to the page where the download was started, or opens the item when there is no such page.
   * Emits when the file may be opened.
   *
   * @param item$       the item of the file
   * @param alreadyLeft whether the user left the download page before the download was allowed
   */
  leaveDownloadPage(item$: Observable<Item>, alreadyLeft = false): Observable<unknown> {
    const navigation = this.getNavigation();
    this.hasPreviousPage = hasValue(navigation?.previousNavigation);

    let left$: Observable<unknown>;
    if (alreadyLeft) {
      left$ = of(true);
    } else if (this.hasPreviousPage && navigation.trigger !== 'popstate' &&
      !String(navigation.previousNavigation.finalUrl).startsWith(getEndUserAgreementPath())) {
      left$ = this.goBack();
    } else {
      left$ = this.openItem(item$);
    }
    return left$.pipe(switchMap(() => this.waitForPage()));
  }

  private goBack(): Observable<unknown> {
    this.location.back();
    return this.router.events.pipe(
      first((event) => event instanceof NavigationEnd || event instanceof NavigationCancel ||
        event instanceof NavigationError || event instanceof NavigationSkipped),
    );
  }

  /**
   * Firefox stops the requests of the page when a file is opened, so the page has to load first.
   */
  private waitForPage(): Observable<unknown> {
    return this.applicationRef.isStable.pipe(
      first((isStable) => isStable),
      timeout({
        first: MAX_PAGE_LOAD_TIME,
        with: () => of(true),
        // a timer in the zone would keep the page from being stable
        scheduler: new LeaveZoneScheduler(this.zone, asyncScheduler),
      }),
      observeOn(new EnterZoneScheduler(this.zone, queueScheduler)),
    );
  }

  /**
   * Shows the item in place of the download page. Emits whether the item is open.
   */
  openItem(item$: Observable<Item>): Observable<boolean> {
    return item$.pipe(
      take(1),
      switchMap((item: Item) => isEmpty(item) ? of(false) :
        this.router.navigateByUrl(getItemPageRoute(item), { replaceUrl: true })),
      catchError(() => of(false)),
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
    if (this.hasPreviousPage) {
      this._window.nativeWindow.location.href = url;
    } else {
      this.hardRedirectService.redirect(url);
    }
  }

  private getNavigation() {
    return this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation;
  }
}
