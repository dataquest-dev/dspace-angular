import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  Observable,
  throwError,
} from 'rxjs';

import { SiteDataService } from '../core/data/site-data.service';
import { Site } from '../core/shared/site.model';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject$,
} from '../shared/remote-data.utils';
import { homePageResolver } from './home-page.resolver';

describe('homePageResolver', () => {
  const site = Object.assign(new Site(), { uuid: 'site-uuid' });

  function resolve(findAll$: Observable<any>): Site {
    TestBed.configureTestingModule({
      providers: [
        { provide: SiteDataService, useValue: { findAll: () => findAll$ } },
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
    let result: Site;
    (TestBed.runInInjectionContext(() => homePageResolver(undefined, undefined)) as Observable<Site>)
      .subscribe((resolved) => result = resolved);
    return result;
  }

  it('should load the site on the server', () => {
    expect(resolve(createSuccessfulRemoteDataObject$({ page: [site] }))).toBe(site);
  });

  it('should not block the page when the site cannot be loaded', () => {
    expect(resolve(createFailedRemoteDataObject$('error', 500))).toBeNull();
  });

  it('should not block the page when the REST API has no link to the sites', () => {
    expect(resolve(throwError(() => new Error('no link')))).toBeNull();
  });
});
