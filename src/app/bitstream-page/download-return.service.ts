import { Location } from '@angular/common';
import {
  ApplicationRef,
  inject,
  Injectable,
  NgZone,
} from '@angular/core';
import {
  Navigation,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
  UrlTree,
} from '@angular/router';
import {
  asyncScheduler,
  from,
  Observable,
  of,
  queueScheduler,
  timer,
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
  isNotEmpty,
} from '../shared/empty.util';

/** The longest time in ms a file waits for the page which replaces the download page. */
const MAX_PAGE_LOAD_TIME = 5000;

/** The longest time in ms a file waits for the link of the previous one. */
const MAX_LINK_REQUEST_TIME = 10000;

/** The longest time in ms the link of a file waits. It expires in one to two seconds. */
const MAX_LINK_WAIT_TIME = 500;

/** The shortest time in ms between two files. */
const FILE_INTERVAL = 2000;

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
  // a timer in the zone would keep the page from being stable
  private outsideZone = new LeaveZoneScheduler(this.zone, asyncScheduler);
  private insideZone = new EnterZoneScheduler(this.zone, queueScheduler);

  private hasPreviousPage = false;
  private nextFileTime = 0;

  /**
   * Goes back to the page where the download was started, or opens the item when there is no such page.
   * Emits when the file may be opened.
   *
   * @param item$      the item of the file
   * @param navigation the navigation which opened the download page
   */
  leaveDownloadPage(item$: Observable<Item>, navigation = this.getNavigation()): Observable<unknown> {
    this.hasPreviousPage = hasValue(navigation?.previousNavigation);

    const canGoBack = this.hasPreviousPage && !this.isFromHistory(navigation) && !this.hasLeft(navigation) &&
      !String(navigation.previousNavigation.finalUrl).startsWith(getEndUserAgreementPath());
    const left$ = canGoBack ? this.goBack(navigation.previousNavigation.finalUrl) : this.openItem(item$, navigation);
    return this.waitForPage(MAX_PAGE_LOAD_TIME, left$).pipe(
      switchMap(() => this.waitForPreviousFile()),
      observeOn(this.insideZone),
    );
  }

  private goBack(previousUrl: UrlTree): Observable<unknown> {
    if (Date.now() < this.nextFileTime) {
      // Back of the browser would stop another file which is just being opened
      return from(this.router.navigateByUrl(previousUrl, { replaceUrl: true })).pipe(catchError(() => of(true)));
    }
    this.location.back();
    return this.router.events.pipe(
      first((event) => event instanceof NavigationEnd || event instanceof NavigationCancel ||
        event instanceof NavigationError || event instanceof NavigationSkipped),
    );
  }

  /**
   * Firefox stops the requests of the page when a file is opened, so the page has to load first.
   *
   * @param maxTime the longest time in ms, with the time of left$
   * @param left$   emits when the page is opened
   */
  private waitForPage(maxTime: number, left$: Observable<unknown> = of(true)): Observable<unknown> {
    return left$.pipe(
      switchMap(() => this.applicationRef.isStable),
      first((isStable) => isStable),
      timeout({
        first: maxTime,
        with: () => of(true),
        scheduler: this.outsideZone,
      }),
      observeOn(this.insideZone),
    );
  }

  /**
   * The browser opens one address at a time, so a file opened right after another one would stop it.
   */
  private waitForPreviousFile(): Observable<unknown> {
    const waitTime = this.nextFileTime - Date.now();
    if (waitTime > 0) {
      // the time changes when the previous file is opened, so check it again
      return timer(Math.min(waitTime, 500), this.outsideZone).pipe(switchMap(() => this.waitForPreviousFile()));
    }
    // openFile() makes it shorter
    this.nextFileTime = Date.now() + MAX_LINK_REQUEST_TIME;
    return of(true);
  }

  /**
   * Shows the item in place of the download page, unless the user is already on another page.
   * Emits false when the file belongs to no item.
   */
  openItem(item$: Observable<Item>, navigation: Navigation): Observable<boolean> {
    return item$.pipe(
      take(1),
      switchMap((item: Item) => {
        if (this.hasLeft(navigation)) {
          return of(true);
        }
        if (isEmpty(item)) {
          return of(false);
        }
        const accessToken = navigation?.finalUrl?.queryParams.accessToken;
        const params = isNotEmpty(accessToken) ? '?accessToken=' + encodeURIComponent(accessToken) : '';
        return this.router.navigateByUrl(getItemPageRoute(item) + params, { replaceUrl: true }).then(() => true);
      }),
      catchError(() => of(true)),
    );
  }

  /**
   * Whether the user came to the download page with Back or Forward of the browser.
   */
  isOpenedFromHistory(navigation: Navigation): boolean {
    if (hasValue(navigation?.previousNavigation)) {
      return this.isFromHistory(navigation);
    }
    const [pageLoad] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return pageLoad?.type === 'back_forward';
  }

  /**
   * Opens the file. When the browser displays it, Back returns to the page before it.
   */
  openFile(url: string) {
    this.delayNextFile();
    if (this.hasPreviousPage) {
      // the user may have opened another page while the link was requested
      this.waitForPage(MAX_LINK_WAIT_TIME).subscribe(() => {
        this.delayNextFile();
        this._window.nativeWindow.location.href = url;
      });
    } else {
      this.hardRedirectService.redirect(url);
    }
  }

  private delayNextFile() {
    this.nextFileTime = Date.now() + FILE_INTERVAL;
  }

  /**
   * The navigation which opens or opened the current page.
   */
  getNavigation(): Navigation {
    return this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation;
  }

  private isFromHistory(navigation: Navigation): boolean {
    // the router sets replaceUrl when a guard redirects Back or Forward, for example after a login
    return navigation.trigger === 'popstate' || navigation.extras?.replaceUrl === true;
  }

  private hasLeft(navigation: Navigation): boolean {
    return this.getNavigation()?.id !== navigation?.id;
  }
}
