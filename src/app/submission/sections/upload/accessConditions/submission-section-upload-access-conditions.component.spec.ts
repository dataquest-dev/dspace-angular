import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { Subject } from 'rxjs';

import { DSONameService } from '../../../../core/breadcrumbs/dso-name.service';
import { GroupDataService } from '../../../../core/eperson/group-data.service';
import { createSuccessfulRemoteDataObject } from '../../../../shared/remote-data.utils';
import { SubmissionSectionUploadAccessConditionsComponent } from './submission-section-upload-access-conditions.component';

describe('SubmissionSectionUploadAccessConditionsComponent', () => {
  const embargo = { name: 'embargo', startDate: '2030-01-01' };
  const conditionOfGroup = { action: 'DEFAULT_BITSTREAM_READ', _links: { group: { href: 'group' } } };

  let fixture: ComponentFixture<SubmissionSectionUploadAccessConditionsComponent>;
  let group$: Subject<any>;

  beforeEach(() => {
    group$ = new Subject();
    TestBed.configureTestingModule({
      imports: [SubmissionSectionUploadAccessConditionsComponent],
      providers: [
        { provide: DSONameService, useValue: { getName: ({ name }) => name } },
        { provide: GroupDataService, useValue: { findByHref: () => group$ } },
      ],
    });
    fixture = TestBed.createComponent(SubmissionSectionUploadAccessConditionsComponent);
  });

  function show(accessConditions: any[]) {
    fixture.componentRef.setInput('accessConditions', accessConditions);
    fixture.detectChanges();
  }

  it('should show only the new conditions when the file is changed', () => {
    show([{ name: 'lease', endDate: '2029-01-01' }]);
    show([embargo]);

    expect(fixture.nativeElement.textContent.trim()).toBe('embargo until 2030-01-01');
  });

  it('should not show a condition whose group is loaded after the file is changed', () => {
    show([conditionOfGroup]);
    show([embargo]);
    group$.next(createSuccessfulRemoteDataObject({ name: 'Anonymous' } as any));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent.trim()).toBe('embargo until 2030-01-01');
  });
});
