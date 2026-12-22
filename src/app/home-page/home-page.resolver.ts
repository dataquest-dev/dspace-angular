import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  ResolveFn,
  RouterStateSnapshot,
} from '@angular/router';
import {
  Observable,
  of,
} from 'rxjs';
import {
  catchError,
  map,
} from 'rxjs/operators';

import { SiteDataService } from '../core/data/site-data.service';
import { getFirstCompletedRemoteData } from '../core/shared/operators';
import { Site } from '../core/shared/site.model';

export const homePageResolver: ResolveFn<Site> = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
  siteService: SiteDataService = inject(SiteDataService),
): Observable<Site> => {
  // A failed request has to end here too, otherwise the server never sends the page
  return siteService.findAll().pipe(
    getFirstCompletedRemoteData(),
    map((sites) => sites.payload?.page?.[0] ?? null),
    catchError(() => of(null)),
  );
};
