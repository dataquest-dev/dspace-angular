import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpHandler,
  HttpRequest,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from 'src/config/app-config.interface';

import { ViewsDownloadsStatisticsService } from './views-downloads-statistics.service';

describe('ViewsDownloadsStatisticsService', () => {
  const baseUrl = 'https://statistics.example.org';
  let service: ViewsDownloadsStatisticsService;
  let httpMock: HttpTestingController;

  const restInterceptor = {
    intercept: (req: HttpRequest<any>, next: HttpHandler) =>
      next.handle(req.clone({ setHeaders: { 'X-CORRELATION-ID': 'test' }, withCredentials: true })),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useValue: restInterceptor, multi: true },
        { provide: APP_CONFIG, useValue: { statistics: { baseUrl, endpoint: '/handle' } } },
      ],
    });
    service = TestBed.inject(ViewsDownloadsStatisticsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should send a plain request, without what the interceptors add', () => {
    TestBed.inject(HttpClient).get('/rest').subscribe();
    expect(httpMock.expectOne('/rest').request.headers.has('X-CORRELATION-ID')).toBeTrue();

    service.getStats('123456789/1').subscribe();

    const { request } = httpMock.expectOne(`${baseUrl}/handle?h=123456789/1`);
    expect(request.headers.keys()).toEqual([]);
    expect(request.withCredentials).toBeFalse();
  });

  it('should return the yearly views and downloads', () => {
    let years;
    service.getStats('123456789/1').subscribe((stats) => years = stats.chartData);

    httpMock.expectOne(`${baseUrl}/handle?h=123456789/1`).flush({
      response: {
        views: { total: { 2026: { nb_hits: 5 }, nb_hits: 5 } },
        downloads: { total: { 2026: { nb_hits: 2 }, nb_hits: 2 } },
      },
    });

    expect(years).toEqual([{ period: '2026', views: 5, downloads: 2 }]);
  });
});
