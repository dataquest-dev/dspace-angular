import { Component } from '@angular/core';
import {
  ReactiveFormsModule,
  UntypedFormBuilder,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { EpicHandleDataService } from '../../core/data/epic-handle-data.service';

// The parts of a prefix can be separated by a dot, for example 21.T11148
export const PREFIX_PATTERN = /^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/;

@Component({
  imports: [
    ReactiveFormsModule,
    TranslateModule,
  ],
  selector: 'ds-epic-handle-prefix',
  templateUrl: './epic-handle-prefix.component.html',
  styleUrls: ['./epic-handle-prefix.component.scss'],
})
export class EpicHandlePrefixComponent {
  // The prefix form
  prefixForm;

  constructor(private formBuilder: UntypedFormBuilder, private router: Router, private epicHandleDataService: EpicHandleDataService) {
    this.prefixForm = this.formBuilder.group(({
      prefix: ['', [Validators.required, Validators.pattern(PREFIX_PATTERN)]],
    }));
  }

  navigateToEpicHandleList(data) {
    if (!data?.prefix) {
      return;
    }

    const trimmedPrefix = (data.prefix || '').trim();
    const isValidTrimmed = PREFIX_PATTERN.test(trimmedPrefix);

    if (isValidTrimmed) {
      this.router.navigate(['/epic-handle-table'], { queryParams: { prefix: trimmedPrefix } });
    }
  }

  /**
   * Check if the prefix field has an error
   */
  hasError(field: string, error: string): boolean {
    const control = this.prefixForm.get(field);
    return control && control.hasError(error) && (control.dirty || control.touched);
  }
}
