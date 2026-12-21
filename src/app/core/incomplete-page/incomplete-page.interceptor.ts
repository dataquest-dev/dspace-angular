import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import {
  Inject,
  Injectable,
} from '@angular/core';
import {
  Observable,
  tap,
} from 'rxjs';

import { RESPONSE } from '../../../express.tokens';

/**
 * Marks the page rendered on the server as incomplete when REST did not answer (status 0) or failed (5xx).
 * server.ts does not save such a page to the cache.
 */
@Injectable()
export class IncompletePageInterceptor implements HttpInterceptor {
  constructor(@Inject(RESPONSE) protected res: any) {
  }

  intercept(httpRequest: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(httpRequest).pipe(
      tap({
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500)) {
            this.res.locals.incompletePage = true;
          }
        },
      }),
    );
  }
}
