import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpResponse,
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
 * Marks the page rendered on the server as incomplete when a REST request failed for a reason that can pass,
 * for example no answer, a timeout, too many requests or a server error. server.ts does not cache such a page.
 */
@Injectable()
export class IncompletePageInterceptor implements HttpInterceptor {
  constructor(@Inject(RESPONSE) protected res: any) {
  }

  intercept(httpRequest: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(httpRequest).pipe(
      tap({
        // AuthInterceptor turns a failed request to an authentication endpoint into a response with the same status
        next: (event: HttpEvent<any>) => {
          if (event instanceof HttpResponse && this.isTransientFailure(event.status)) {
            this.res.locals.incompletePage = true;
          }
        },
        // A status below 400 means that the body of the answer could not be read
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && (error.status < 400 || this.isTransientFailure(error.status))) {
            this.res.locals.incompletePage = true;
          }
        },
      }),
    );
  }

  private isTransientFailure(status: number): boolean {
    return status === 0 || status === 408 || status === 429 || status >= 500;
  }
}
