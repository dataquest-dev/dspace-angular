import {
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';

import { RESPONSE } from '../../../express.tokens';

const isTransientFailure = (status: number): boolean => status === 0 || status === 408 || status === 429 || status >= 500;

/**
 * Marks the page rendered on the server as incomplete when a REST request failed for a reason that can pass,
 * for example no answer, a timeout, too many requests or a server error. server.ts does not cache such a page.
 * Register it after withInterceptorsFromDi(), so it sees the error before AuthInterceptor turns it into a response.
 */
export const incompletePageInterceptor: HttpInterceptorFn = (req, next) => {
  const res = inject(RESPONSE);
  return next(req).pipe(
    tap({
      // A status below 400 means that the body of the answer could not be read
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && (error.status < 400 || isTransientFailure(error.status))) {
          res.locals.incompletePage = true;
        }
      },
    }),
  );
};
