import {
  ChangeDetectionStrategy,
  NO_ERRORS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';

import { PersonInputSuggestionsComponent } from './person-input-suggestions.component';

describe('PersonInputSuggestionsComponent', () => {
  let component: PersonInputSuggestionsComponent;
  let fixture: ComponentFixture<PersonInputSuggestionsComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [
        FormsModule,
        PersonInputSuggestionsComponent,
        TranslateModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).overrideComponent(PersonInputSuggestionsComponent, {
      set: { changeDetection: ChangeDetectionStrategy.Default },
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(PersonInputSuggestionsComponent);
    component = fixture.componentInstance;
  });

  describe('When a suggestion has HTML markup', () => {
    it('should render the markup as text', () => {
      component.suggestions = ['Doe <b>J.</b>'];
      fixture.detectChanges();
      const option: HTMLElement = fixture.nativeElement.querySelector('.dropdown-item span');
      expect(option.querySelector('b')).toBeNull();
      expect(option.textContent).toEqual('Doe <b>J.</b>');
    });
  });
});
