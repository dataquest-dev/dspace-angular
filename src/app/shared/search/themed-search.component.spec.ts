import {
  Component,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { filter } from 'rxjs/operators';

import { hasValue } from '../empty.util';
import { getMockThemeService } from '../mocks/theme-service.mock';
import { ThemeService } from '../theme-support/theme.service';
import { ThemedSearchComponent } from './themed-search.component';

@Component({
  selector: 'ds-base-search',
  template: '',
})
class SearchStubComponent {
  @Input() renderOnServerSide: boolean;
}

describe('ThemedSearchComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ThemedSearchComponent],
      providers: [
        { provide: ThemeService, useValue: getMockThemeService() },
      ],
    });
    spyOn(ThemedSearchComponent.prototype as any, 'importThemedComponent').and.callFake(() => Promise.reject(new Error('no theme')));
    spyOn(ThemedSearchComponent.prototype as any, 'importUnthemedComponent').and.callFake(() => Promise.resolve({ SearchComponent: SearchStubComponent }));
  });

  it('should pass renderOnServerSide to the search component', async () => {
    const fixture = TestBed.createComponent(ThemedSearchComponent);
    fixture.componentInstance.renderOnServerSide = true;
    fixture.detectChanges();

    const compRef = await firstValueFrom(fixture.componentInstance.compRef$.pipe(filter((ref) => hasValue(ref))));

    expect((compRef.instance as any).renderOnServerSide).toBeTrue();
  });
});
