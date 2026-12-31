import { Location } from '@angular/common';
import {
  ApplicationRef,
  NgZone,
} from '@angular/core';
import {
  fakeAsync,
  flushMicrotasks,
  TestBed,
  tick,
} from '@angular/core/testing';
import {
  NavigationEnd,
  Router,
} from '@angular/router';
import {
  BehaviorSubject,
  NEVER,
  of,
  Subject,
} from 'rxjs';

import { HardRedirectService } from '../core/services/hard-redirect.service';
import { NativeWindowService } from '../core/services/window.service';
import { Item } from '../core/shared/item.model';
import { DownloadReturnService } from './download-return.service';

describe('DownloadReturnService', () => {
  const item = Object.assign(new Item(), { uuid: 'item-uuid', metadata: {} });

  let service: DownloadReturnService;
  let router;
  let location;
  let left: jasmine.Spy;

  beforeEach(() => {
    router = jasmine.createSpyObj('router', { navigateByUrl: Promise.resolve(true), currentNavigation: null });
    router.events = new Subject();
    location = jasmine.createSpyObj('location', ['back']);
    left = jasmine.createSpy('left');
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: Location, useValue: location },
        { provide: HardRedirectService, useValue: jasmine.createSpyObj('hardRedirectService', ['redirect']) },
        { provide: NativeWindowService, useValue: { nativeWindow: { location: { href: '' } } } },
      ],
    });
    service = TestBed.inject(DownloadReturnService);
  });

  const leaveDownloadPage = (trigger: string, previousUrl: string) => {
    router.lastSuccessfulNavigation = { trigger, previousNavigation: { finalUrl: previousUrl } };
    service.leaveDownloadPage(of(item)).subscribe(left);
    flushMicrotasks();
  };

  it('should go back to the previous page', fakeAsync(() => {
    leaveDownloadPage('imperative', '/search?query=corpus');

    expect(location.back).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  }));

  it('should open the item when the previous page was the End User Agreement', fakeAsync(() => {
    leaveDownloadPage('imperative', '/info/end-user-agreement?redirect=%2Fbitstreams%2Fbitstream-uuid%2Fdownload');

    expect(location.back).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/items/item-uuid', { replaceUrl: true });
    expect(left).toHaveBeenCalledTimes(1);
  }));

  it('should open the item when the user came to the download page with Back', fakeAsync(() => {
    leaveDownloadPage('popstate', '/home');

    expect(location.back).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/items/item-uuid', { replaceUrl: true });
    expect(left).toHaveBeenCalledTimes(1);
  }));

  it('should open the item when a guard redirected Back to the download page', fakeAsync(() => {
    const navigation: any = { trigger: 'imperative', previousNavigation: { finalUrl: '/home' }, extras: { replaceUrl: true } };
    router.lastSuccessfulNavigation = navigation;
    service.leaveDownloadPage(of(item)).subscribe(left);
    flushMicrotasks();

    expect(service.isOpenedFromHistory(navigation)).toBeTrue();
    expect(location.back).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/items/item-uuid', { replaceUrl: true });
  }));

  it('should keep the access token on the item page', fakeAsync(() => {
    router.lastSuccessfulNavigation = { previousNavigation: null, finalUrl: { queryParams: { dtoken: 'token', accessToken: 'a+b' } } };
    service.leaveDownloadPage(of(item)).subscribe(left);
    flushMicrotasks();

    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/items/item-uuid?accessToken=a%2Bb', { replaceUrl: true });
  }));

  it('should let the file open when the item page cannot be loaded', fakeAsync(() => {
    router.navigateByUrl.and.returnValue(Promise.reject(new Error('Loading chunk failed')));

    service.leaveDownloadPage(of(item)).subscribe({ next: left, error: () => undefined });
    flushMicrotasks();

    expect(left).toHaveBeenCalledTimes(1);
  }));

  it('should not use Back of the browser while another file is being opened', fakeAsync(() => {
    leaveDownloadPage('imperative', '/items/item-uuid');
    router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));
    flushMicrotasks();
    service.openFile('file-link');

    leaveDownloadPage('imperative', '/items/item-uuid');

    expect(location.back).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/items/item-uuid', { replaceUrl: true });

    tick(2000);
    service.openFile('file-link');
    leaveDownloadPage('imperative', '/items/item-uuid');

    expect(location.back).toHaveBeenCalledTimes(1);

    tick(2000);
    service.openFile('file-link');
    tick(2000);
    leaveDownloadPage('imperative', '/items/item-uuid');

    expect(location.back).toHaveBeenCalledTimes(2);
  }));

  it('should return to the previous page, not to the item, while another file is being opened', fakeAsync(() => {
    leaveDownloadPage('imperative', '/search?query=corpus');
    router.events.next(new NavigationEnd(3, '/search?query=corpus', '/search?query=corpus'));
    flushMicrotasks();

    leaveDownloadPage('imperative', '/search?query=corpus');

    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/search?query=corpus', { replaceUrl: true });
    tick(2000);
  }));

  it('should leave two seconds for a file from the moment it was opened', fakeAsync(() => {
    leaveDownloadPage('imperative', '/items/item-uuid');
    router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));
    // the server needed a second and a half for the link
    tick(1500);
    service.openFile('file-link');
    tick(1000);

    leaveDownloadPage('imperative', '/items/item-uuid');

    expect(location.back).toHaveBeenCalledTimes(1);
    tick(2000);
  }));

  it('should leave two seconds also for a file opened by a direct link', fakeAsync(() => {
    router.lastSuccessfulNavigation = { previousNavigation: null };
    service.leaveDownloadPage(of(item)).subscribe(left);
    tick(1500);
    service.openFile('file-link');
    tick(1000);

    leaveDownloadPage('imperative', '/items/item-uuid');

    expect(location.back).not.toHaveBeenCalled();
    tick(2000);
  }));

  it('should leave two seconds also after a file which was opened late', fakeAsync(() => {
    const thirdLeft = jasmine.createSpy('thirdLeft');
    router.lastSuccessfulNavigation = { previousNavigation: null };
    service.leaveDownloadPage(of(item)).subscribe();
    service.leaveDownloadPage(of(item)).subscribe(left);
    service.leaveDownloadPage(of(item)).subscribe(thirdLeft);
    flushMicrotasks();
    service.openFile('file-link');

    tick(2000);
    expect(left).toHaveBeenCalledTimes(1);

    // the server needed a second and a half for the link of the second file
    tick(1500);
    service.openFile('file-link');
    tick(1900);
    expect(thirdLeft).not.toHaveBeenCalled();

    tick(200);
    expect(thirdLeft).toHaveBeenCalledTimes(1);
  }));

  it('should wait until the server gives the link of the previous file', fakeAsync(() => {
    router.lastSuccessfulNavigation = { previousNavigation: null };
    service.leaveDownloadPage(of(item)).subscribe();
    service.leaveDownloadPage(of(item)).subscribe(left);

    tick(7000);
    expect(left).not.toHaveBeenCalled();

    service.openFile('file-link');
    tick(1900);
    expect(left).not.toHaveBeenCalled();

    tick(600);
    expect(left).toHaveBeenCalledTimes(1);
  }));

  it('should not wait longer than ten seconds for the link of the previous file', fakeAsync(() => {
    router.lastSuccessfulNavigation = { previousNavigation: null };
    service.leaveDownloadPage(of(item)).subscribe();
    service.leaveDownloadPage(of(item)).subscribe(left);

    tick(9900);
    expect(left).not.toHaveBeenCalled();

    tick(600);
    expect(left).toHaveBeenCalledTimes(1);
  }));

  it('should not keep the page from being stable while a file waits for another one', fakeAsync(() => {
    const zone = TestBed.inject(NgZone);
    router.lastSuccessfulNavigation = { previousNavigation: null };
    zone.run(() => {
      service.leaveDownloadPage(of(item)).subscribe();
      service.leaveDownloadPage(of(item)).subscribe(left);
    });
    flushMicrotasks();
    service.openFile('file-link');

    expect(left).not.toHaveBeenCalled();
    expect(zone.hasPendingMacrotasks).toBeFalse();

    tick(2000);
    expect(left).toHaveBeenCalledTimes(1);
  }));

  it('should not wait longer than five seconds for the item', fakeAsync(() => {
    router.lastSuccessfulNavigation = { previousNavigation: null };
    service.leaveDownloadPage(NEVER).subscribe(left);

    tick(4900);
    expect(left).not.toHaveBeenCalled();

    tick(200);
    expect(left).toHaveBeenCalledTimes(1);
  }));

  describe('while the previous page is loading', () => {
    let isStable$: BehaviorSubject<boolean>;

    beforeEach(() => {
      isStable$ = new BehaviorSubject(false);
      spyOnProperty(TestBed.inject(ApplicationRef), 'isStable').and.returnValue(isStable$);
    });

    it('should wait with the file', fakeAsync(() => {
      leaveDownloadPage('imperative', '/items/item-uuid');
      router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));

      expect(left).not.toHaveBeenCalled();

      isStable$.next(true);
      flushMicrotasks();

      expect(left).toHaveBeenCalledTimes(1);
      tick(5000);
    }));

    it('should not wait longer than five seconds', fakeAsync(() => {
      leaveDownloadPage('imperative', '/items/item-uuid');
      router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));

      tick(4900);
      expect(left).not.toHaveBeenCalled();

      tick(200);
      expect(left).toHaveBeenCalledTimes(1);
    }));

    it('should not open a file while the user is opening another page', fakeAsync(() => {
      const { location: address } = TestBed.inject(NativeWindowService).nativeWindow;
      isStable$.next(true);
      leaveDownloadPage('imperative', '/items/item-uuid');
      router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));
      isStable$.next(false);

      service.openFile('file-link');
      flushMicrotasks();
      expect(address.href).toBe('');

      isStable$.next(true);
      flushMicrotasks();
      expect(address.href).toBe('file-link');
      tick(1000);
    }));

    it('should open the file before its link expires', fakeAsync(() => {
      leaveDownloadPage('imperative', '/items/item-uuid');

      service.openFile('file-link');
      tick(500);

      expect(TestBed.inject(NativeWindowService).nativeWindow.location.href).toBe('file-link');
      tick(5000);
    }));

    it('should not open two files at once', fakeAsync(() => {
      const nextLeft = jasmine.createSpy('nextLeft');
      leaveDownloadPage('imperative', '/items/item-uuid');
      router.events.next(new NavigationEnd(3, '/items/item-uuid', '/items/item-uuid'));
      service.leaveDownloadPage(of(item)).subscribe(nextLeft);
      router.events.next(new NavigationEnd(5, '/items/item-uuid', '/items/item-uuid'));

      isStable$.next(true);
      flushMicrotasks();
      expect(left).toHaveBeenCalledTimes(1);
      expect(nextLeft).not.toHaveBeenCalled();

      service.openFile('file-link');
      tick(2000);
      expect(nextLeft).toHaveBeenCalledTimes(1);
    }));
  });
});
