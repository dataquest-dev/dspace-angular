import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { EffectsModule } from '@ngrx/effects';
import {
  combineReducers,
  Store,
  StoreModule,
} from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';
import {
  of,
  Subject,
} from 'rxjs';

import { storeModuleConfig } from '../app.reducer';
import { DSONameService } from '../core/breadcrumbs/dso-name.service';
import { RemoteDataBuildService } from '../core/cache/builders/remote-data-build.service';
import { CollectionDataService } from '../core/data/collection-data.service';
import { RemoteData } from '../core/data/remote-data';
import { RequestService } from '../core/data/request.service';
import { JsonPatchOperationPathCombiner } from '../core/json-patch/builder/json-patch-operation-path-combiner';
import { JsonPatchOperationsBuilder } from '../core/json-patch/builder/json-patch-operations-builder';
import { JsonPatchOperationsEffects } from '../core/json-patch/json-patch-operations.effects';
import { jsonPatchOperationsReducer } from '../core/json-patch/json-patch-operations.reducer';
import { RouteService } from '../core/services/route.service';
import { HALEndpointService } from '../core/shared/hal-endpoint.service';
import { SearchService } from '../core/shared/search/search.service';
import { SubmissionJsonPatchOperationsService } from '../core/submission/submission-json-patch-operations.service';
import { SubmissionRestService } from '../core/submission/submission-rest.service';
import { FormBuilderService } from '../shared/form/builder/form-builder.service';
import { FormService } from '../shared/form/form.service';
import { getMockFormService } from '../shared/mocks/form-service.mock';
import {
  mockSubmissionId,
  mockSubmissionState,
} from '../shared/mocks/submission.mock';
import { NotificationsService } from '../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createSuccessfulRemoteDataObject,
} from '../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../shared/testing/hal-endpoint-service.stub';
import { NotificationsServiceStub } from '../shared/testing/notifications-service.stub';
import { SubmissionFormCollectionComponent } from './form/collection/submission-form-collection.component';
import { CancelSubmissionFormAction } from './objects/submission-objects.actions';
import { SectionsService } from './sections/sections.service';
import { SubmissionSectionUploadFileEditComponent } from './sections/upload/file/edit/section-upload-file-edit.component';
import { SubmissionSectionUploadFileComponent } from './sections/upload/file/section-upload-file.component';
import { submissionReducers } from './submission.reducers';
import { SubmissionService } from './submission.service';

describe('Changes of a file and of the collection while the submission is being saved', () => {

  const submissionId = mockSubmissionId;
  const files = ['first', 'second', 'third'].map((uuid) => ({ uuid, metadata: {} }));
  const newCollection = { id: 'new-collection', name: 'New collection' };
  const titlePath = new JsonPatchOperationPathCombiner('sections', 'traditionalpageone').getPath('dc.title/0');

  let requests: { id: string, operations: string[], answer$: Subject<RemoteData<any>> }[];
  let submission$: Subject<RemoteData<any>>;
  let operationsBuilder: JsonPatchOperationsBuilder;
  let operationsService: SubmissionJsonPatchOperationsService;
  let notificationsService: NotificationsServiceStub;
  let activeModal: any;

  beforeEach(() => {
    let lastId = 0;
    requests = [];
    submission$ = new Subject();
    activeModal = jasmine.createSpyObj('activeModal', ['close', 'dismiss']);
    const submission = mockSubmissionState[submissionId];

    [SubmissionSectionUploadFileComponent, SubmissionSectionUploadFileEditComponent, SubmissionFormCollectionComponent]
      .forEach((component: any) => TestBed.overrideComponent(component, { set: { template: '', imports: [] } }));
    TestBed.configureTestingModule({
      imports: [
        StoreModule.forRoot({
          core: combineReducers({ 'json/patch': jsonPatchOperationsReducer }),
          submission: combineReducers(submissionReducers),
        }, {
          ...storeModuleConfig,
          initialState: {
            submission: { objects: { [submissionId]: { ...submission, sections: { ...submission.sections, upload: { ...submission.sections.upload, data: { files } } } } } },
          } as any,
        }),
        EffectsModule.forRoot([JsonPatchOperationsEffects]),
        TranslateModule.forRoot(),
      ],
      providers: [
        SubmissionService,
        {
          provide: RequestService,
          useValue: {
            generateRequestId: () => `request-${++lastId}`,
            send: ({ uuid, body }) => requests.push({ id: uuid, operations: body.map(({ op, path }) => `${op} ${path}`), answer$: new Subject() }),
          },
        },
        { provide: RemoteDataBuildService, useValue: { buildFromRequestUUID: (id: string) => requests.find((request) => request.id === id).answer$ } },
        { provide: HALEndpointService, useValue: new HALEndpointServiceStub('workspaceitems') },
        { provide: Router, useValue: { routerState: { snapshot: { url: `/workspaceitems/${submissionId}/edit` } } } },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: FormService, useValue: getMockFormService() },
        { provide: NgbActiveModal, useValue: activeModal },
        ...[SubmissionRestService, RouteService, SearchService, FormBuilderService, CollectionDataService, SectionsService, DSONameService]
          .map((service) => ({ provide: service, useValue: {} })),
      ],
    });

    operationsBuilder = TestBed.inject(JsonPatchOperationsBuilder);
    operationsService = TestBed.inject(SubmissionJsonPatchOperationsService);
    notificationsService = TestBed.inject(NotificationsService as any);
    spyOn(TestBed.inject(SubmissionService), 'retrieveSubmission').and.returnValue(submission$);
  });

  function saveTitle() {
    operationsBuilder.replace(titlePath, 'New title', true);
    operationsService.jsonPatchByResourceType('workspaceitems', submissionId, 'sections').subscribe();
  }

  function accept(request: number, answer: any = { id: submissionId, sections: {} }) {
    requests[request].answer$.next(createSuccessfulRemoteDataObject({ dataDefinition: [answer] }, Date.now() + 1000));
  }

  function refuse(request: number) {
    requests[request].answer$.next(createFailedRemoteDataObject('Refused', 422, Date.now() + 1000));
  }

  function sentOperations() {
    return requests.map(({ operations }) => operations);
  }

  function create<T>(component: new (...args: any[]) => T, inputs: any): T {
    return Object.assign(TestBed.createComponent(component).componentInstance as any, { submissionId, ...inputs });
  }

  function deleteFile(index: number): any {
    const file: any = create(SubmissionSectionUploadFileComponent, {
      sectionId: 'upload', fileId: files[index].uuid, fileIndex: `${index}`, isPrimary: null, pathCombiner: new JsonPatchOperationPathCombiner('sections', 'upload'),
    });
    file.processingDelete$.next(true);
    file.deleteFile();
    return file;
  }

  function saveDescription(index: number): any {
    const formService: any = TestBed.inject(FormService);
    formService.isValid.and.returnValue(of(true));
    formService.getFormData.and.returnValue(of({ primary: [null], metadata: { dc_description: [{ value: 'New description' }] } }));
    const dialog: any = create(SubmissionSectionUploadFileEditComponent, {
      sectionId: 'upload', fileId: files[index].uuid, fileIndex: `${index}`, fileData: files[index], isPrimary: null,
      pathCombiner: new JsonPatchOperationPathCombiner('sections', 'upload'), formRef: { formGroup: null },
    });
    dialog.onSubmit();
    return dialog;
  }

  function changeCollection(): any {
    const collection: any = create(SubmissionFormCollectionComponent, {
      selectedCollectionId: 'old-collection', pathCombiner: new JsonPatchOperationPathCombiner('sections', 'collection'),
    });
    collection.onSelect({ collection: newCollection });
    return collection;
  }

  const saveOfTitle = ['replace /sections/traditionalpageone/dc.title/0'];
  const saveOfDescription = (index: number) => [`add /sections/upload/files/${index}/metadata/dc.description`];
  const changeOfCollection = ['replace /sections/collection'];

  it('should send the description of a file after the running save', () => {
    saveTitle();
    const dialog = saveDescription(0);
    expect(sentOperations()).toEqual([saveOfTitle]);

    accept(0);
    expect(sentOperations()).toEqual([saveOfTitle, saveOfDescription(0)]);

    accept(1, { id: submissionId, sections: { upload: { files } } });
    expect(dialog.isSaving).toBeFalse();
    expect(activeModal.close).toHaveBeenCalled();
  });

  it('should delete a file after the running save', () => {
    saveTitle();
    const file = deleteFile(0);
    expect(sentOperations()).toEqual([saveOfTitle]);

    accept(0);
    expect(sentOperations()).toEqual([saveOfTitle, ['remove /sections/upload/files/0']]);

    accept(1);
    expect(file.processingDelete$.getValue()).toBeFalse();
  });

  it('should change the collection after the running save', () => {
    saveTitle();
    const collection = changeCollection();
    expect(sentOperations()).toEqual([saveOfTitle]);

    accept(0);
    expect(sentOperations()).toEqual([saveOfTitle, changeOfCollection]);

    accept(1);
    submission$.next(createSuccessfulRemoteDataObject({ id: submissionId }));
    expect(collection.selectedCollectionId).toBe(newCollection.id);
  });

  it('should delete the right file when a file before it is deleted first', () => {
    deleteFile(0);
    deleteFile(1);

    accept(0);
    // The second file is the first one now
    expect(sentOperations()).toEqual([['remove /sections/upload/files/0'], ['remove /sections/upload/files/0']]);
  });

  it('should save the description of the right file when a file before it is deleted first', () => {
    deleteFile(0);
    saveDescription(2);

    accept(0);
    expect(sentOperations()).toEqual([['remove /sections/upload/files/0'], saveOfDescription(1)]);
  });

  it('should show an error and the buttons of the file dialog when the answer has no files', () => {
    const dialog = saveDescription(0);

    accept(0);
    expect(dialog.isSaving).toBeFalse();
    expect(notificationsService.error).toHaveBeenCalledTimes(1);
  });

  it('should show an error and the buttons of the file dialog when the save is skipped', () => {
    saveTitle();
    const dialog = saveDescription(0);
    TestBed.inject(Store).dispatch(new CancelSubmissionFormAction());

    accept(0);
    expect(sentOperations()).toEqual([saveOfTitle]);
    expect(dialog.isSaving).toBeFalse();
    expect(notificationsService.error).toHaveBeenCalledTimes(1);
  });

  describe('when the server refuses the change', () => {
    [
      { name: 'the description of a file', change: () => saveDescription(0), isRunning: (dialog) => dialog.isSaving },
      { name: 'the delete of a file', change: () => deleteFile(0), isRunning: (file) => file.processingDelete$.getValue() },
      { name: 'the change of the collection', change: () => changeCollection(), isRunning: (collection) => collection.processingChange$.getValue() },
    ].forEach(({ name, change, isRunning }) => {
      it(`should show it to the user and save the title without ${name}`, () => {
        const component = change();

        refuse(0);
        expect(notificationsService.error).toHaveBeenCalledTimes(1);
        expect(isRunning(component)).toBeFalse();

        saveTitle();
        expect(sentOperations()[1]).toEqual(saveOfTitle);
      });
    });

    it('should show it to the user when the submission can not be loaded after the change of the collection', () => {
      const collection = changeCollection();

      accept(0);
      submission$.next(createFailedRemoteDataObject('Server error', 500));

      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(collection.processingChange$.getValue()).toBeFalse();
    });

    it('should still send the description of a file when the running save is refused', () => {
      operationsBuilder.replace(titlePath, 'New title', true);
      operationsService.jsonPatchByResourceType('workspaceitems', submissionId, 'sections').subscribe({ error: () => null });
      saveDescription(0);

      refuse(0);
      expect(sentOperations()).toEqual([saveOfTitle, saveOfDescription(0)]);
    });
  });
});
