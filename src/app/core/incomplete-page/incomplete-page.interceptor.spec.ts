import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  catchError,
  Observable,
  of,
} from 'rxjs';

import { RESPONSE } from '../../../express.tokens';
import { incompletePageInterceptor } from './incomplete-page.interceptor';

/**
 * Turns every error into a response with the same status, as AuthInterceptor does for authentication requests.
 */
@Injectable()
class ErrorToResponseInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req).pipe(catchError((error: unknown) => of(new HttpResponse({ status: (error as HttpErrorResponse).status }))));
  }
}

describe('incompletePageInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let response: any;

  beforeEach(() => {
    response = { locals: {} };

    TestBed.configureTestingModule({
      providers: [
        { provide: HTTP_INTERCEPTORS, useClass: ErrorToResponseInterceptor, multi: true },
        { provide: RESPONSE, useValue: response },
        provideHttpClient(withInterceptorsFromDi(), withInterceptors([incompletePageInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  const get = () => {
    http.get('test-url').subscribe({ error: () => undefined });
    return httpMock.expectOne('test-url');
  };

  it('should mark the page when REST did not answer', () => {
    get().error(new ProgressEvent('error'));

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should mark the page when REST failed, also when another interceptor turned the failure into a response', () => {
    get().flush('', { status: 503, statusText: 'Service Unavailable' });

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should mark the page when REST asked to slow down', () => {
    get().flush('', { status: 429, statusText: 'Too Many Requests' });

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should mark the page when the answer could not be read', () => {
    get().error(new ProgressEvent('error'), { status: 200, statusText: 'OK' });

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should not mark the page when REST answered or refused the access', () => {
    get().flush({});
    get().flush('', { status: 401, statusText: 'Unauthorized' });
    get().flush('', { status: 404, statusText: 'Not Found' });

    expect(response.locals.incompletePage).toBeUndefined();
  });
});
