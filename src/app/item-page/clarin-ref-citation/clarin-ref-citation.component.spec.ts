import { Clipboard } from '@angular/cdk/clipboard';
import { ApplicationRef } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  NgbModal,
  NgbTooltipConfig,
  NgbTooltipModule,
} from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  BehaviorSubject,
  NEVER,
  of,
} from 'rxjs';

import { RemoteDataBuildService } from '../../core/cache/builders/remote-data-build.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { RequestService } from '../../core/data/request.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import {
  createFailedRemoteDataObject,
  createSuccessfulRemoteDataObject,
} from '../../shared/remote-data.utils';
import { ClarinRefCitationComponent } from './clarin-ref-citation.component';

describe('ClarinRefCitationComponent', () => {
  const handleUrl = 'https://hdl.handle.net/123456789/1';
  const displayText = 'Doe, 2024, <i>Title<img src="x" onerror="void 0"></i>, ' +
    '<a href="javascript:void 0">bad link</a>, <a href="' + handleUrl + '">' + handleUrl + '</a>.' +
    '<script>void 0</script>';

  let fixture: ComponentFixture<ClarinRefCitationComponent>;
  let citation: HTMLElement;
  let rdbService: jasmine.SpyObj<RemoteDataBuildService>;

  const showCitation = async () => {
    fixture = TestBed.createComponent(ClarinRefCitationComponent);
    fixture.componentInstance.item = Object.assign(new Item(), { handle: '123456789/1', metadata: {} });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    citation = fixture.nativeElement.querySelector('.clarin-ref-box-text');
  };

  beforeEach(async () => {
    rdbService = jasmine.createSpyObj('rdbService', {
      buildFromRequestUUID: of(createSuccessfulRemoteDataObject({ displayText })),
    });
    await TestBed.configureTestingModule({
      imports: [ClarinRefCitationComponent, TranslateModule.forRoot(), NgbTooltipModule],
      providers: [
        { provide: ConfigurationDataService, useValue: {} },
        { provide: RequestService, useValue: jasmine.createSpyObj('requestService', ['generateRequestId', 'send']) },
        { provide: HALEndpointService, useValue: { getRootHref: () => 'https://rest.test/server/api' } },
        { provide: RemoteDataBuildService, useValue: rdbService },
      ],
    }).compileComponents();

    await showCitation();
  });

  it('should not render scripts or event handlers from the display text', () => {
    expect(citation.querySelector('script')).toBeNull();
    expect(citation.querySelector('[onerror]')).toBeNull();
    expect(citation.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it('should have buttons for the exports and the copy, so the keyboard reaches them', () => {
    const openModal = spyOn(fixture.componentInstance, 'openModal');
    const copyText = spyOn(fixture.componentInstance, 'copyText');
    const buttons: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));

    expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'item.refbox.citation.bibtex.button', 'item.refbox.citation.cmdi.button', 'item.refbox.citation.copy.button',
    ]);
    buttons.forEach((button) => button.click());
    expect(openModal.calls.allArgs()).toEqual([['bibtex'], ['cmdi']]);
    expect(copyText).toHaveBeenCalledTimes(1);
  });

  it('should keep the citation formatting', () => {
    expect(citation.querySelector('i').textContent).toBe('Title');
    expect(citation.querySelector('a[href="' + handleUrl + '"]').textContent).toBe(handleUrl);
  });

  it('should open its own tooltip on a click and leave the other tooltips of the app alone', () => {
    fixture.nativeElement.querySelector('.clarin-ref-box-copy-wrapper').click();
    expect(fixture.componentInstance.tooltipRef.isOpen()).toBeTrue();
    expect(TestBed.inject(NgbTooltipConfig).triggers).toBe('hover focus');
  });

  it('should keep the copy button disabled until the citation is loaded', async () => {
    const copy = spyOn(TestBed.inject(Clipboard), 'copy');
    rdbService.buildFromRequestUUID.and.returnValue(NEVER);
    await showCitation();
    const button = fixture.nativeElement.querySelector('.clarin-ref-box-copy-wrapper');
    // without the button the browser would not take over the one from the server
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    button?.click();
    expect(copy).not.toHaveBeenCalled();
    expect(document.querySelector('ngb-tooltip-window')).toBeNull();
  });

  describe('when the server does not return the citation', () => {
    beforeEach(async () => {
      // the answer stays open like in the app, so a wait for a success never ends
      rdbService.buildFromRequestUUID.and.returnValue(new BehaviorSubject(createFailedRemoteDataObject('Internal Server Error', 500)));
      await showCitation();
    });

    it('should say it in the box and offer nothing to copy', () => {
      expect(citation.textContent.trim()).toBe('item.refbox.citation.error');
      expect(fixture.nativeElement.querySelector('.clarin-ref-box-copy-wrapper')).toBeNull();
    });

    it('should say it in the window of an export and offer nothing to copy', async () => {
      const opened = fixture.componentInstance.openModal('bibtex').then(() => 'opened');
      expect(await Promise.race([opened, new Promise((resolve) => setTimeout(resolve, 100))])).toBe('opened');
      TestBed.inject(ApplicationRef).tick();

      const modal = document.querySelector('ds-clarin-ref-citation-modal');
      expect(modal.textContent).toContain('item.refbox.citation.error');
      expect(modal.querySelector('textarea')).toBeNull();
      TestBed.inject(NgbModal).dismissAll();
    });
  });
});
