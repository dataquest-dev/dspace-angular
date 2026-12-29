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

  const hits = { total: { 2025: { 3: { 7: { nb_hits: 4 }, nb_hits: 4 }, nb_hits: 4 }, nb_hits: 4 } };
  const noHits = { total: {} };
  const noHitsInMonth = { total: { 2025: { 1: { nb_hits: 1 }, nb_hits: 1 }, nb_hits: 1 } };

  [
    { name: 'views and no downloads', views: hits, downloads: noHits, expected: { views: 4, downloads: 0 } },
    { name: 'downloads and no views', views: noHits, downloads: hits, expected: { views: 0, downloads: 4 } },
  ].forEach(({ name, views, downloads, expected }) => {
    it(`should return the months of a year with ${name}`, () => {
      let months;
      service.getStats('123456789/1', '2025').subscribe((stats) => months = stats.chartData);
      httpMock.expectOne(`${baseUrl}/handle?h=123456789/1&date=2025`).flush({ response: { views, downloads } });

      expect(months.length).toBe(12);
      expect(months[2]).toEqual({ period: '3', ...expected });
    });

    [noHits, noHitsInMonth].forEach((empty) => {
      it(`should return the days of a month with ${name}, when the service sends ${JSON.stringify(empty)}`, () => {
        let days;
        service.getStats('123456789/1', '2025', '3').subscribe((stats) => days = stats.chartData);
        httpMock.expectOne(`${baseUrl}/handle?h=123456789/1&date=2025-3`).flush({
          response: { views: views === noHits ? empty : views, downloads: downloads === noHits ? empty : downloads },
        });

        expect(days.length).toBe(31);
        expect(days[6]).toEqual({ period: '7', ...expected });
      });
    });
  });
});
