import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import {
  AsyncSubject,
  Observable,
  of,
  queueScheduler,
} from 'rxjs';
import {
  filter,
  finalize,
  mergeMap,
  subscribeOn,
  switchMap,
  take,
} from 'rxjs/operators';

import {
  hasNoValue,
  hasValue,
} from '../../shared/empty.util';
import { RemoteDataBuildService } from '../cache/builders/remote-data-build.service';
import { CoreState } from '../core-state.model';
import { SubmissionPatchRequest } from '../data/request.models';
import { RequestService } from '../data/request.service';
import { JsonPatchOperationsService } from '../json-patch/json-patch-operations.service';
import { jsonPatchOperationsByResourceType } from '../json-patch/selectors';
import { HALEndpointService } from '../shared/hal-endpoint.service';
import { SubmitDataResponseDefinitionObject } from '../shared/submit-data-response-definition.model';
import { URLCombiner } from '../url-combiner/url-combiner';

/**
 * A service that provides methods to make JSON Patch requests.
 */
@Injectable({ providedIn: 'root' })
export class SubmissionJsonPatchOperationsService extends JsonPatchOperationsService<SubmitDataResponseDefinitionObject, SubmissionPatchRequest> {
  protected linkPath = '';
  protected patchRequestConstructor = SubmissionPatchRequest;

  /**
   * Emits when the last save in the queue is done, see {@link inQueue}
   */
  private lastInQueue$: Observable<any> = of(null);

  constructor(
    protected requestService: RequestService,
    protected store: Store<CoreState>,
    protected rdbService: RemoteDataBuildService,
    protected halService: HALEndpointService) {

    super();
  }

  /**
   * Run a save when all the saves before it are done. A patch is not sent while another one is running,
   * and two saves that wait only for the running patch would both send the same changes.
   */
  inQueue<T>(submissionId: string, save: () => Observable<T>): Observable<T> {
    const previousSave$ = this.lastInQueue$;
    const done$ = new AsyncSubject<void>();
    this.lastInQueue$ = done$;
    return previousSave$.pipe(
      switchMap(() => this.store),
      // The patch before an upload does not use this queue
      filter((state) => hasNoValue(jsonPatchOperationsByResourceType('sections')(state)?.transactionStartTime)),
      take(1),
      // The user may have left this submission in the meantime. The changes that wait now belong to another one
      filter((state: any) => hasValue(state.submission?.objects?.[submissionId])),
      // The store runs its updates one by one in this scheduler. The save has to read it after the operations it adds
      mergeMap(() => save().pipe(subscribeOn(queueScheduler))),
      finalize(() => {
        done$.next();
        done$.complete();
      }),
    );
  }

  /**
   * Return an instance for RestRequest class
   *
   * @param uuid
   *    The request uuid
   * @param href
   *    The request href
   * @param body
   *    The request body
   * @return Object<PatchRequestDefinition>
   *    instance of PatchRequestDefinition
   */
  protected getRequestInstance(uuid: string, href: string, body?: any): SubmissionPatchRequest {
    return new this.patchRequestConstructor(uuid, new URLCombiner(href, '?embed=item').toString(), body);
  }

}
