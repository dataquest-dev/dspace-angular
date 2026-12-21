import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse,
  HttpRequest,
  HttpResponse,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  of,
  throwError,
} from 'rxjs';

import { RESPONSE } from '../../../express.tokens';
import { IncompletePageInterceptor } from './incomplete-page.interceptor';

describe('IncompletePageInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let response: any;

  beforeEach(() => {
    response = { locals: {} };

    TestBed.configureTestingModule({
      providers: [
        { provide: HTTP_INTERCEPTORS, useClass: IncompletePageInterceptor, multi: true },
        { provide: RESPONSE, useValue: response },
        provideHttpClient(withInterceptorsFromDi()),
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

  it('should mark the page when REST failed', () => {
    get().flush('', { status: 503, statusText: 'Service Unavailable' });

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should mark the page when REST asked to slow down', () => {
    get().flush('', { status: 429, statusText: 'Too Many Requests' });

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should mark the page when the answer could not be read', () => {
    const interceptor = new IncompletePageInterceptor(response);
    const error = new HttpErrorResponse({ status: 200, error: new SyntaxError('Unexpected token') });

    interceptor.intercept(new HttpRequest('GET', 'test-url'), { handle: () => throwError(() => error) })
      .subscribe({ error: () => undefined });

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should mark the page when a failure was turned into a response', () => {
    const interceptor = new IncompletePageInterceptor(response);

    interceptor.intercept(new HttpRequest('GET', 'test-url'), { handle: () => of(new HttpResponse({ status: 503 })) })
      .subscribe();

    expect(response.locals.incompletePage).toBeTrue();
  });

  it('should not mark the page when REST answered or refused the access', () => {
    get().flush({});
    get().flush('', { status: 401, statusText: 'Unauthorized' });
    get().flush('', { status: 404, statusText: 'Not Found' });

    expect(response.locals.incompletePage).toBeUndefined();
  });
});
