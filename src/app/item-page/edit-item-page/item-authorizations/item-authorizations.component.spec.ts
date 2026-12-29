import {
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
import { of } from 'rxjs';

import { LinkService } from '../../../core/cache/builders/link.service';
import { MAX_PAGE_SIZE } from '../../../core/data/find-list-options.model';
import { Bitstream } from '../../../core/shared/bitstream.model';
import { Bundle } from '../../../core/shared/bundle.model';
import { Item } from '../../../core/shared/item.model';
import { AlertComponent } from '../../../shared/alert/alert.component';
import { getMockLinkService } from '../../../shared/mocks/link-service.mock';
import {
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../shared/remote-data.utils';
import { ResourcePoliciesComponent } from '../../../shared/resource-policies/resource-policies.component';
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

  const linkService: any = getMockLinkService();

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
    TestBed.configureTestingModule({
      imports: [
        NoopAnimationsModule,
        TranslateModule.forRoot(),
        ItemAuthorizationsComponent,
        TestComponent,
      ],
      providers: [
        { provide: LinkService, useValue: linkService },
        { provide: ActivatedRoute, useValue: routeStub },
        ItemAuthorizationsComponent,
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

    it('should get the item\'s bundle', () => {

      expect(comp.bundles$).toBeObservable(cold('a', {
        a: bundles,
      }));

    });
  });

  describe('with more files than are shown at first', () => {
    const createBundle = (id: string, size: number) => Object.assign(new Bundle(), {
      id,
      uuid: id,
      bitstreams: createSuccessfulRemoteDataObject$(createPaginatedList(
        Array.from({ length: size }, (_, i) => Object.assign(new Bitstream(), { id: `${id}-${i}`, uuid: `${id}-${i}` })),
      )),
    });
    const area = (id: string): HTMLElement => fixture.nativeElement.querySelector(`#${id}`);
    const shownFiles = (id: string): number => area(id).querySelectorAll('ds-resource-policies').length;
    const loadMoreButton = (id: string): HTMLButtonElement => area(id).querySelector('button');
    const loadMore = (id: string) => {
      loadMoreButton(id).click();
      fixture.detectChanges();
    };

    beforeEach(() => {
      const itemWithFiles = Object.assign(new Item(), {
        id: 'item',
        uuid: 'item',
        bundles: createSuccessfulRemoteDataObject$(createPaginatedList([
          createBundle('ORIGINAL', 9), createBundle('TEXT', 9), createBundle('LICENSE', 4),
        ])),
      });
      TestBed.overrideProvider(ActivatedRoute, { useValue: { data: of({ dso: createSuccessfulRemoteDataObject(itemWithFiles) }) } });
      linkService.resolveLink.calls.reset();
      linkService.resolveLink.and.callFake((object) => object);
      fixture = TestBed.createComponent(ItemAuthorizationsComponent);
      fixture.detectChanges();
    });

    it('should ask the server for all files of a bundle', () => {
      const bundlesLink = linkService.resolveLink.calls.mostRecent().args[1];
      expect(bundlesLink.linksToFollow[0].findListOptions?.elementsPerPage).toBe(MAX_PAGE_SIZE);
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

    it('should not offer more files when all of them are shown', () => {
      expect(shownFiles('LICENSE')).toBe(4);
      expect(loadMoreButton('LICENSE')).toBeNull();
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
