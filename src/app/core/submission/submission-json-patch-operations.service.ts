import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import {
  defer,
  Observable,
  of,
  queueScheduler,
  ReplaySubject,
  throwError,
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
   * Emits when the last save in the queue of a submission is done, see {@link inQueue}
   */
  private lastInQueue$: Record<string, Observable<any>> = {};

  /**
   * How many saves in the queue have got an answer, by the submission id
   */
  private answers: Record<string, number> = {};

  /**
   * How many saves in the queue have failed, by the submission id
   */
  private failures: Record<string, number> = {};

  constructor(
    protected requestService: RequestService,
    protected store: Store<CoreState>,
    protected rdbService: RemoteDataBuildService,
    protected halService: HALEndpointService) {

    super();
  }

  /**
   * Run a save when all the saves of the submission before it are done. A patch is not sent while another one is running,
   * and two saves that wait only for the running patch would both send the same changes.
   * The save is finished even when nobody waits for its answer any more, otherwise the next ones would wait forever.
   *
   * @param submissionId
   *    The submission id
   * @param save
   *    The function that sends the save
   * @param needsPrevious
   *    True to fail when a save that this one waits for has failed
   * @param failIfLeft
   *    True to fail when the user leaves the submission before the save is sent, false to skip it.
   *    It is the same when they have opened the submission again
   * @param isManual
   *    True when the user asked for this save. They get the answer also after leaving the submission,
   *    and an error when the submission is deposited before the save is sent
   * @param load
   *    The function that loads the answer when a save before this one has sent its changes too
   */
  inQueue<T>(
    submissionId: string,
    save: () => Observable<T>,
    { needsPrevious = false, failIfLeft = false, isManual = false, load = null }: { needsPrevious?: boolean, failIfLeft?: boolean, isManual?: boolean, load?: () => Observable<T> } = {},
  ): Observable<T> {
    const getSubmission = (state: any) => state.submission?.objects?.[submissionId];
    const isOpen = (state: any) => hasValue(getSubmission(state));
    const deletionsBefore = this.deletions;
    const hasLeft = () => this.deletions !== deletionsBefore;
    const answersBefore = this.answers[submissionId];
    const failuresBefore = this.failures[submissionId];
    const previousSave$ = this.lastInQueue$[submissionId] ?? of(null);
    const answer$ = new ReplaySubject<T>(1);
    this.lastInQueue$[submissionId] = answer$.pipe(last(null, null), catchError(() => of(null)));

    previousSave$.pipe(
      // The store runs its updates one by one in this scheduler. The previous save may have started a deposit or loaded another form
      observeOn(queueScheduler),
      switchMap(() => this.store),
      // The patch before an upload and the deposit do not use this queue
      filter((state: any) => hasNoValue(jsonPatchOperationsByResourceType('sections')(state)?.transactionStartTime)
        && !getSubmission(state)?.depositPending && !getSubmission(state)?.isLoading),
      take(1),
      // The answer of the previous save gets into the sections one update later
      observeOn(queueScheduler),
      // The user may have left this submission in the meantime. The changes that wait now belong to another one
      filter((state) => failIfLeft || (!hasLeft() && (isManual || isOpen(state)))),
      // The save has to read the store after the operations it adds
      mergeMap((state) => hasLeft() || !isOpen(state) || (needsPrevious && this.failures[submissionId] !== failuresBefore)
        ? throwError(() => new Error('The save was not sent'))
        : defer(() => save().pipe(subscribeOn(queueScheduler))).pipe(
          tap({ error: () => {
            // A new Deposit does not depend on a save from before the user left and opened the submission again
            if (!hasLeft()) {
              this.failures[submissionId] = (this.failures[submissionId] ?? 0) + 1;
            }
          } }),
        )),
      // The answer of the save before this one may be older than the last upload
      mergeMap((answer) => !answer && load && this.answers[submissionId] !== answersBefore ? load() : of(answer)),
      tap((answer) => this.answers[submissionId] = (this.answers[submissionId] ?? 0) + (answer ? 1 : 0)),
      withLatestFrom(this.store),
      filter(([, state]) => isManual || isOpen(state)),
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
