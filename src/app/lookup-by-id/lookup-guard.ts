import { Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivate,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import {
  Observable,
  of,
} from 'rxjs';
import {
  switchMap,
  take,
} from 'rxjs/operators';

import { AuthService } from '../core/auth/auth.service';
import { DsoRedirectService } from '../core/data/dso-redirect.service';
import { RemoteData } from '../core/data/remote-data';
import { IdentifierType } from '../core/data/request.models';
import { ServerResponseService } from '../core/services/server-response.service';
import { returnForbiddenUrlTreeOrLoginOnFalse } from '../core/shared/authorized.operators';
import { DSpaceObject } from '../core/shared/dspace-object.model';

interface LookupParams {
  type: IdentifierType;
  id: string;
}

@Injectable()
export class LookupGuard implements CanActivate {

  constructor(
    private dsoService: DsoRedirectService,
    private authService: AuthService,
    private router: Router,
    private serverResponseService: ServerResponseService,
  ) {
  }

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<boolean | UrlTree> {
    const params = this.getLookupParams(route);
    return this.dsoService.findByIdAndIDType(params.id, params.type).pipe(
      switchMap((response: RemoteData<DSpaceObject>) => {
        // A restricted object is reported by REST as 401/403 rather than 404. Without this branch the
        // guard activates the route and the identifier resolves to the generic not-found page, which
        // leaks the fact that the object exists and loses the authentication prompt.
        if (response.hasFailed && (response.statusCode === 401 || response.statusCode === 403)) {
          // Set the response status so server-side rendering does not cache the login/forbidden page
          // as HTTP 200 under the identifier's URL. No-op in the browser.
          this.serverResponseService.setStatus(response.statusCode);
          // `false` = not authorized: the login page for anonymous users, the forbidden page for
          // authenticated ones, mirroring the /items/:id behaviour. take(1) because isAuthenticated()
          // never completes.
          return of(false).pipe(
            returnForbiddenUrlTreeOrLoginOnFalse(this.router, this.authService, state.url),
            take(1),
          );
        }
        // Any other failure (404, 5xx) activates the route so ObjectNotFoundComponent renders.
        return of(response.hasFailed);
      }),
    );
  }

  private getLookupParams(route: ActivatedRouteSnapshot): LookupParams {
    let type;
    let id;
    const idType = route.params.idType;

    // If the idType is not recognized, assume a legacy handle request (handle/prefix/id)
    if (idType !== IdentifierType.HANDLE && idType !== IdentifierType.UUID) {
      type = IdentifierType.HANDLE;
      const prefix = route.params.idType;
      const handleId = route.params.id;
      id = `hdl:${prefix}/${handleId}`;

    } else if (route.params.idType === IdentifierType.HANDLE) {
      type = IdentifierType.HANDLE;
      id = 'hdl:' + route.params.id;

    } else {
      type = IdentifierType.UUID;
      id = route.params.id;
    }
    return {
      type: type,
      id: id,
    };
  }
}
