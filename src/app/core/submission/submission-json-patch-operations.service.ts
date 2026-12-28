import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import {
  Observable,
  of,
  queueScheduler,
  ReplaySubject,
} from 'rxjs';
import {
  catchError,
  filter,
  last,
  map,
  mergeMap,
  observeOn,
  subscribeOn,
  switchMap,
  take,
  tap,
  withLatestFrom,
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

  /**
   * The last answer of the server to a save in the queue. A change of the collection has another kind of answer, which is not kept
   */
  private lastAnswer: { submissionId: string, answer: any } = null;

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
   * The save is finished even when nobody waits for its answer any more, otherwise the next ones would wait forever.
   */
  inQueue<T>(submissionId: string, save: () => Observable<T>): Observable<T> {
    const isOpen = (state: any) => hasValue(state.submission?.objects?.[submissionId]);
    const answerBefore = this.lastAnswer;
    const previousSave$ = this.lastInQueue$;
    const answer$ = new ReplaySubject<T>(1);
    this.lastInQueue$ = answer$.pipe(last(null, null), catchError(() => of(null)));

    previousSave$.pipe(
      // The store runs its updates one by one in this scheduler. The previous save may have started a deposit
      observeOn(queueScheduler),
      switchMap(() => this.store),
      // The patch before an upload and the deposit do not use this queue
      filter((state: any) => hasNoValue(jsonPatchOperationsByResourceType('sections')(state)?.transactionStartTime)
        && !state.submission?.objects?.[submissionId]?.depositPending),
      take(1),
      // The user may have left this submission in the meantime. The changes that wait now belong to another one
      filter(isOpen),
      // The save has to read the store after the operations it adds
      mergeMap(() => save().pipe(subscribeOn(queueScheduler))),
      // A save before this one may have sent its changes too. Then this one has no answer of its own and gets the last one
      map((answer) => answer ?? (this.lastAnswer !== answerBefore && this.lastAnswer.submissionId === submissionId ? this.lastAnswer.answer : null)),
      tap((answer) => this.lastAnswer = { submissionId, answer: Array.isArray(answer) ? answer : null }),
      withLatestFrom(this.store),
      filter(([, state]) => isOpen(state)),
      map(([answer]) => answer),
    ).subscribe(answer$);

    return answer$;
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
