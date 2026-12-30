import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  NO_ERRORS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  inject,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { cold } from 'jasmine-marbles';
import {
  defer,
  Observable,
  of,
  Subject,
} from 'rxjs';

import { LinkService } from '../../../core/cache/builders/link.service';
import { BitstreamDataService } from '../../../core/data/bitstream-data.service';
import { FindListOptions } from '../../../core/data/find-list-options.model';
import {
  buildPaginatedList,
  PaginatedList,
} from '../../../core/data/paginated-list.model';
import { RemoteData } from '../../../core/data/remote-data';
import { Bitstream } from '../../../core/shared/bitstream.model';
import { Bundle } from '../../../core/shared/bundle.model';
import { Item } from '../../../core/shared/item.model';
import { PageInfo } from '../../../core/shared/page-info.model';
import { AlertComponent } from '../../../shared/alert/alert.component';
import { getMockLinkService } from '../../../shared/mocks/link-service.mock';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../shared/remote-data.utils';
import { ResourcePoliciesComponent } from '../../../shared/resource-policies/resource-policies.component';
import { NotificationsServiceStub } from '../../../shared/testing/notifications-service.stub';
import {
  createPaginatedList,
  createTestComponent,
} from '../../../shared/testing/utils.test';
import { ItemAuthorizationsComponent } from './item-authorizations.component';

describe('ItemAuthorizationsComponent test suite', () => {
  let comp: ItemAuthorizationsComponent;
  let compAsAny: any;
  let fixture: ComponentFixture<ItemAuthorizationsComponent>;
  let de;
  let notificationsService: NotificationsServiceStub;

  const linkService: any = getMockLinkService();
  const bitstreamDataService = jasmine.createSpyObj('BitstreamDataService', ['findAllByBundle']);

  const bitstream1 = Object.assign(new Bitstream(), {
    id: 'bitstream1',
    uuid: 'bitstream1',
  });
  const bitstream2 = Object.assign(new Bitstream(), {
    id: 'bitstream2',
    uuid: 'bitstream2',
  });
  const bitstream3 = Object.assign(new Bitstream(), {
    id: 'bitstream3',
    uuid: 'bitstream3',
  });
  const bitstream4 = Object.assign(new Bitstream(), {
    id: 'bitstream4',
    uuid: 'bitstream4',
  });
  const bundle1 = Object.assign(new Bundle(), {
    id: 'bundle1',
    uuid: 'bundle1',
    _links: {
      self: { href: 'bundle1-selflink' },
    },
    bitstreams: createSuccessfulRemoteDataObject$(createPaginatedList([bitstream1, bitstream2])),
  });
  const bundle2 = Object.assign(new Bundle(), {
    id: 'bundle2',
    uuid: 'bundle2',
    _links: {
      self: { href: 'bundle2-selflink' },
    },
    bitstreams: createSuccessfulRemoteDataObject$(createPaginatedList([bitstream3, bitstream4])),
  });
  const bundles = [bundle1, bundle2];

  const item = Object.assign(new Item(), {
    uuid: 'item',
    id: 'item',
    _links: {
      self: { href: 'item-selflink' },
    },
    bundles: createSuccessfulRemoteDataObject$(createPaginatedList([bundle1, bundle2])),
  });

  const routeStub = {
    data: of({
      dso: createSuccessfulRemoteDataObject(item),
    }),
  };

  beforeEach(waitForAsync(() => {
    notificationsService = new NotificationsServiceStub();
    TestBed.configureTestingModule({
      imports: [
        NoopAnimationsModule,
        TranslateModule.forRoot(),
        ItemAuthorizationsComponent,
        TestComponent,
      ],
      providers: [
        { provide: LinkService, useValue: linkService },
        { provide: BitstreamDataService, useValue: bitstreamDataService },
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: NotificationsService, useValue: notificationsService },
        ItemAuthorizationsComponent,
        ChangeDetectorRef,
      ],
      schemas: [
        NO_ERRORS_SCHEMA,
      ],
    })
      .overrideComponent(ItemAuthorizationsComponent, {
        remove: { imports: [
          ResourcePoliciesComponent,
          AlertComponent,
        ] },
      })
      .compileComponents();
  }));

  describe('', () => {
    let testComp: TestComponent;
    let testFixture: ComponentFixture<TestComponent>;

    // synchronous beforeEach
    beforeEach(() => {
      const html = `
        <ds-item-authorizations></ds-item-authorizations>`;

      testFixture = createTestComponent(html, TestComponent) as ComponentFixture<TestComponent>;
      testComp = testFixture.componentInstance;
    });

    afterEach(() => {
      testFixture.destroy();
    });

    it('should create ItemAuthorizationsComponent', inject([ItemAuthorizationsComponent], (app: ItemAuthorizationsComponent) => {

      expect(app).toBeDefined();

    }));
  });

  describe('', () => {
    beforeEach(() => {
      fixture = TestBed.createComponent(ItemAuthorizationsComponent);
      comp = fixture.componentInstance;
      compAsAny = fixture.componentInstance;
      linkService.resolveLink.and.callFake((object, link) => object);
      fixture.detectChanges();
    });

    afterEach(() => {
      comp = null;
      compAsAny = null;
      de = null;
      fixture.destroy();
    });

    it('should init bundles and bitstreams map  properly', () => {
      expect(compAsAny.subs.length).toBe(2);
      expect(compAsAny.bundles$.value).toEqual(bundles);
      expect(compAsAny.bundleBitstreamsMap.has('bundle1')).toBeTruthy();
      expect(compAsAny.bundleBitstreamsMap.has('bundle2')).toBeTruthy();
      let bitstreamList = compAsAny.bundleBitstreamsMap.get('bundle1');
      expect(bitstreamList.bitstreams).toBeObservable(cold('(a|)', {
        a : [bitstream1, bitstream2],
      }));
      bitstreamList = compAsAny.bundleBitstreamsMap.get('bundle2');
      expect(bitstreamList.bitstreams).toBeObservable(cold('(a|)', {
        a: [bitstream3, bitstream4],
      }));
    });

    it('should show an error when the server does not send the files of a bundle', () => {
      const bundle = Object.assign(new Bundle(), { bitstreams: createFailedRemoteDataObject$('Internal Server Error', 500) });
      compAsAny.getBundleBitstreams(bundle).subscribe();
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
    });

    it('should get the item\'s bundle', () => {

      expect(comp.bundles$).toBeObservable(cold('a', {
        a: bundles,
      }));

    });
  });

  describe('with more files than are shown at first', () => {
    const sizes = { ORIGINAL: 9, TEXT: 9, LICENSE: 4, EMPTY: 0 };
    // the answer of the server with one page of files
    const filesPage = (id: string, page: number) => {
      const files = Array.from({ length: sizes[id] }, (_, i) => Object.assign(new Bitstream(), { id: `${id}-${i}`, uuid: `${id}-${i}` }));
      return createSuccessfulRemoteDataObject(buildPaginatedList(
        new PageInfo({ elementsPerPage: 4, totalElements: files.length, totalPages: Math.ceil(files.length / 4), currentPage: page }),
        files.slice((page - 1) * 4, page * 4),
      ));
    };
    let firstPage$: (id: string) => Observable<RemoteData<PaginatedList<Bitstream>>>;
    const createBundle = (id: string) => Object.assign(new Bundle(), { id, uuid: id, bitstreams: defer(() => firstPage$(id)) });
    let hostFixture: ComponentFixture<TestComponent>;
    const area = (id: string): HTMLElement => hostFixture.nativeElement.querySelector(`#${id}`);
    const shownFiles = (id: string): number => area(id).querySelectorAll('ds-resource-policies').length;
    const loadMoreButton = (id: string): HTMLButtonElement => area(id).querySelector('button');
    const loadMore = (id: string) => {
      loadMoreButton(id)?.click();
      hostFixture.detectChanges();
    };
    const openPage = () => {
      hostFixture = TestBed.createComponent(TestComponent);
      hostFixture.detectChanges();
    };

    beforeEach(() => {
      firstPage$ = (id: string) => of(filesPage(id, 1));
      const itemWithFiles = Object.assign(new Item(), {
        id: 'item',
        uuid: 'item',
        bundles: createSuccessfulRemoteDataObject$(createPaginatedList(Object.keys(sizes).map(createBundle))),
      });
      TestBed.overrideProvider(ActivatedRoute, { useValue: { data: of({ dso: createSuccessfulRemoteDataObject(itemWithFiles) }) } });
      linkService.resolveLink.calls.reset();
      linkService.resolveLink.and.callFake((object) => object);
      bitstreamDataService.findAllByBundle.and.callFake((bundle: Bundle, options: FindListOptions) => of(filesPage(bundle.id, options.currentPage)));
      // draws again only after an event or a call of markForCheck, like the edit item page
      TestBed.overrideComponent(TestComponent, { set: {
        changeDetection: ChangeDetectionStrategy.OnPush,
        imports: [ItemAuthorizationsComponent],
        template: '<ds-item-authorizations></ds-item-authorizations>',
      } });
      openPage();
    });

    it('should ask the server only for the files that are shown', () => {
      const filesLink = linkService.resolveLink.calls.mostRecent().args[1].linksToFollow[0];
      expect(filesLink.findListOptions?.elementsPerPage).toBe(4);
      expect(filesLink.shouldEmbed).toBeFalse();
    });

    it('should load more files in every bundle on its own', () => {
      loadMore('ORIGINAL');
      loadMore('ORIGINAL');
      expect(shownFiles('ORIGINAL')).toBe(9);
      expect(loadMoreButton('ORIGINAL')).toBeNull();

      loadMore('TEXT');
      expect(shownFiles('TEXT')).toBe(8);
      expect(loadMoreButton('TEXT')).not.toBeNull();

      loadMore('TEXT');
      expect(shownFiles('TEXT')).toBe(9);
      expect(loadMoreButton('TEXT')).toBeNull();
    });

    it('should show the next files as soon as the server answers', () => {
      const answer$ = new Subject<RemoteData<PaginatedList<Bitstream>>>();
      bitstreamDataService.findAllByBundle.and.returnValue(answer$);
      loadMore('ORIGINAL');
      expect(shownFiles('ORIGINAL')).toBe(4);
      answer$.next(filesPage('ORIGINAL', 2));
      hostFixture.detectChanges();

      expect(shownFiles('ORIGINAL')).toBe(8);
    });

    it('should add the next files only once when the button is clicked twice', () => {
      const answer$ = new Subject<RemoteData<PaginatedList<Bitstream>>>();
      bitstreamDataService.findAllByBundle.and.returnValue(answer$);
      loadMore('ORIGINAL');
      loadMore('ORIGINAL');
      answer$.next(filesPage('ORIGINAL', 2));
      hostFixture.detectChanges();

      expect(shownFiles('ORIGINAL')).toBe(8);
    });

    it('should show an error when the server fails and ask it again with the next click', () => {
      bitstreamDataService.findAllByBundle.and.returnValue(createFailedRemoteDataObject$('Internal Server Error', 500));
      loadMore('ORIGINAL');
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(shownFiles('ORIGINAL')).toBe(4);

      bitstreamDataService.findAllByBundle.and.returnValue(of(filesPage('ORIGINAL', 2)));
      loadMore('ORIGINAL');
      expect(shownFiles('ORIGINAL')).toBe(8);
      const useCachedVersion = bitstreamDataService.findAllByBundle.calls.mostRecent().args[2];
      expect(useCachedVersion).toBeFalse();
    });

    it('should not ask again for the files that are already shown', () => {
      // after 15 minutes they are not in the cache and the server can fail
      firstPage$ = () => createFailedRemoteDataObject$('Internal Server Error', 500);
      loadMore('ORIGINAL');

      expect(notificationsService.error).not.toHaveBeenCalled();
      expect(shownFiles('ORIGINAL')).toBe(8);
    });

    it('should offer the first files again when the server failed', () => {
      firstPage$ = () => createFailedRemoteDataObject$('Internal Server Error', 500);
      openPage();
      expect(area('ORIGINAL')).withContext('the files of the bundle').not.toBeNull();

      loadMore('ORIGINAL');
      expect(shownFiles('ORIGINAL')).toBe(4);
      loadMore('ORIGINAL');
      expect(shownFiles('ORIGINAL')).toBe(8);
      expect(notificationsService.error).withContext('one for every bundle').toHaveBeenCalledTimes(4);
    });

    it('should not show an error to a user who left the page before the server answered', () => {
      const answer$ = new Subject<RemoteData<PaginatedList<Bitstream>>>();
      firstPage$ = () => answer$;
      openPage();
      hostFixture.destroy();

      answer$.next(createFailedRemoteDataObject('Internal Server Error', 500));
      expect(notificationsService.error).not.toHaveBeenCalled();
    });

    it('should not offer more files when all of them are shown', () => {
      expect(shownFiles('LICENSE')).toBe(4);
      expect(loadMoreButton('LICENSE')).toBeNull();
      expect(area('EMPTY')).toBeNull();
    });
  });
});

// declare a test component
@Component({
  selector: 'ds-test-cmp',
  template: ``,
})
class TestComponent {

}
