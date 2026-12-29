import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { getMockThemeService } from '../shared/mocks/theme-service.mock';
import { ThemeService } from '../shared/theme-support/theme.service';
import { ThemedCommunityPageComponent } from './themed-community-page.component';

describe('ThemedCommunityPageComponent', () => {
  let fixture: ComponentFixture<ThemedCommunityPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ThemedCommunityPageComponent],
      providers: [{ provide: ThemeService, useValue: getMockThemeService() }],
    }).compileComponents();
    // The page itself is still being loaded
    spyOn(ThemedCommunityPageComponent.prototype, 'initComponentInstance');
    fixture = TestBed.createComponent(ThemedCommunityPageComponent);
    fixture.detectChanges();
  });

  it('should fill the window while the page is being loaded, so that the footer does not jump', () => {
    expect(fixture.nativeElement.getBoundingClientRect().height).toBeGreaterThanOrEqual(window.innerHeight);
  });
});
