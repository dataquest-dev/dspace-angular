import { ErrorHandler } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { EffectsModule } from '@ngrx/effects';
import {
  combineReducers,
  Store,
  StoreModule,
} from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';
import cloneDeep from 'lodash/cloneDeep';
import {
  of,
  queueScheduler,
  Subject,
  throwError,
} from 'rxjs';
import { take } from 'rxjs/operators';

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
import { SubmissionObjectDataService } from '../core/submission/submission-object-data.service';
import { SubmissionRestService } from '../core/submission/submission-rest.service';
import { WorkspaceitemDataService } from '../core/submission/workspaceitem-data.service';
import { FormBuilderService } from '../shared/form/builder/form-builder.service';
import { FormService } from '../shared/form/form.service';
import { getMockFormService } from '../shared/mocks/form-service.mock';
import {
  mockSubmissionDefinition,
  mockSubmissionId,
  mockSubmissionState,
} from '../shared/mocks/submission.mock';
import { NotificationsService } from '../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../shared/remote-data.utils';
import { HALEndpointServiceStub } from '../shared/testing/hal-endpoint-service.stub';
import { NotificationsServiceStub } from '../shared/testing/notifications-service.stub';
import { SubmissionFormCollectionComponent } from './form/collection/submission-form-collection.component';
import {
  CancelSubmissionFormAction,
  InitSubmissionFormAction,
  SaveAndDepositSubmissionAction,
  SaveForLaterSubmissionFormAction,
  SaveSubmissionFormAction,
  SaveSubmissionSectionFormAction,
  UpdateSectionDataAction,
} from './objects/submission-objects.actions';
import { SubmissionObjectEffects } from './objects/submission-objects.effects';
import { SectionsService } from './sections/sections.service';
import { SectionsType } from './sections/sections-type';
import { SubmissionSectionUploadFileEditComponent } from './sections/upload/file/edit/section-upload-file-edit.component';
import { SubmissionSectionUploadFileComponent } from './sections/upload/file/section-upload-file.component';
import { SectionUploadService } from './sections/upload/section-upload.service';
import { submissionReducers } from './submission.reducers';
import { SubmissionService } from './submission.service';

describe('Changes of a file and of the collection while the submission is being saved', () => {

  const submissionId = mockSubmissionId;
  const nextSubmissionId = '827';
  const files = ['first', 'second', 'third'].map((uuid) => ({ uuid, metadata: {} }));
  const newCollection = { id: 'new-collection', name: 'New collection' };
  const form = new JsonPatchOperationPathCombiner('sections', 'traditionalpageone');
  const upload = new JsonPatchOperationPathCombiner('sections', 'upload');
  const titlePath = form.getPath('dc.title/0');

  let requests: { id: string, operations: string[], answer$: Subject<RemoteData<any>> }[];
  let submission$: Subject<RemoteData<any>>;
  let operationsBuilder: JsonPatchOperationsBuilder;
  let operationsService: SubmissionJsonPatchOperationsService;
  let notificationsService: NotificationsServiceStub;
  let activeModal: any;
  let store: Store<any>;
  let fixture: ComponentFixture<any>;

  beforeEach(() => {
    let lastId = 0;
    requests = [];
    submission$ = new Subject();
    activeModal = jasmine.createSpyObj('activeModal', ['close', 'dismiss']);
    // The store freezes everything it gets, and other tests change these mocks
    const submission = cloneDeep(mockSubmissionState[submissionId]);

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
            submission: {
              objects: {
                [submissionId]: { ...submission, sections: { ...submission.sections, upload: { ...submission.sections.upload, sectionType: SectionsType.Upload, data: { files } } } },
                [nextSubmissionId]: submission,
              },
            },
          } as any,
        }),
        EffectsModule.forRoot([JsonPatchOperationsEffects, SubmissionObjectEffects]),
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
        { provide: SectionsService, useValue: { getSectionState: () => of({ sectionType: SectionsType.Upload }) } },
        { provide: SubmissionObjectDataService, useValue: { findById: () => createSuccessfulRemoteDataObject$({ id: submissionId, sections: {} }) } },
        ...[
          SubmissionRestService, RouteService, SearchService, FormBuilderService, CollectionDataService, DSONameService, WorkspaceitemDataService,
        ].map((service: any) => ({ provide: service, useValue: {} })),
      ],
    });

    operationsBuilder = TestBed.inject(JsonPatchOperationsBuilder);
    operationsService = TestBed.inject(SubmissionJsonPatchOperationsService);
    notificationsService = TestBed.inject(NotificationsService as any);
    store = TestBed.inject(Store);
    spyOn(TestBed.inject(SubmissionService), 'retrieveSubmission').and.returnValue(submission$);
  });

  function saveTitle() {
    operationsBuilder.replace(titlePath, 'New title', true);
    operationsService.jsonPatchByResourceType('workspaceitems', submissionId, 'sections').subscribe();
  }

  // An answer comes from the store, so inside its scheduler
  function answer(request: number, remoteData: RemoteData<any>) {
    queueScheduler.schedule(() => requests[request].answer$.next(remoteData));
  }

  function accept(request: number, submission: any = { id: submissionId, sections: {} }) {
    answer(request, createSuccessfulRemoteDataObject({ dataDefinition: [submission] }, Date.now() + 1000));
  }

  function refuse(request: number) {
    answer(request, createFailedRemoteDataObject('Refused', 422, Date.now() + 1000));
  }

  function leave() {
    store.dispatch(new CancelSubmissionFormAction());
    operationsService.deletePendingJsonPatchOperations();
  }

  function sentOperations() {
    return requests.map(({ operations }) => operations);
  }

  function create<T>(component: new (...args: any[]) => T, inputs: any): T {
    fixture = TestBed.createComponent(component);
    return Object.assign(fixture.componentInstance, { submissionId, ...inputs });
  }

  function deleteFile(index: number): any {
    const file: any = create(SubmissionSectionUploadFileComponent, {
      sectionId: 'upload', fileId: files[index].uuid, fileIndex: `${index}`, isPrimary: null, pathCombiner: upload,
    });
    file.processingDelete$.next(true);
    file.deleteFile();
    return file;
  }

  function saveDescription(index: number, primary = false): any {
    const formService: any = TestBed.inject(FormService);
    formService.isValid.and.returnValue(of(true));
    formService.getFormData.and.returnValue(of({ primary: [primary], metadata: { dc_description: [{ value: 'New description' }] } }));
    const dialog: any = create(SubmissionSectionUploadFileEditComponent, {
      sectionId: 'upload', fileId: files[index].uuid, fileIndex: `${index}`, fileData: files[index], isPrimary: null,
      pathCombiner: upload, formRef: { formGroup: null },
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

  function saveForm() {
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveSubmissionFormAction(submissionId));
  }

  function saveSection(sectionId: string) {
    store.dispatch(new SaveSubmissionSectionFormAction(submissionId, sectionId));
  }

  function uploadSection(): any {
    let section: any;
    store.pipe(take(1)).subscribe((state) => section = state.submission.objects[submissionId].sections.upload.data);
    return section;
  }

  function filesInList(): any[] {
    return uploadSection().files;
  }

  const saveOfTitle = ['replace /sections/traditionalpageone/dc.title/0'];
  const saveOfDescription = (index: number) => [`add /sections/upload/files/${index}/metadata/dc.description`];
  const changeOfCollection = ['replace /sections/collection'];
  const deleteOfFile = (index: number) => [`remove /sections/upload/files/${index}`];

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
    expect(sentOperations()).toEqual([saveOfTitle, deleteOfFile(0)]);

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
    expect(sentOperations()).toEqual([deleteOfFile(0), deleteOfFile(0)]);
  });

  it('should save the description of the right file when a file before it is deleted first', () => {
    deleteFile(0);
    saveDescription(2);

    accept(0);
    expect(sentOperations()).toEqual([deleteOfFile(0), saveOfDescription(1)]);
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

  it('should keep the primary file that is chosen just before the save of a description', () => {
    operationsBuilder.add(upload.getPath('primary'), 'first', false, true);
    saveSection('upload');
    saveDescription(1);

    accept(0, { id: submissionId, sections: { upload: { primary: 'first', files } } });
    expect(sentOperations()).toEqual([['add /sections/upload/primary'], saveOfDescription(1)]);
  });

  it('should replace the primary file that is chosen just before another one is chosen in the file dialog', () => {
    operationsBuilder.add(upload.getPath('primary'), 'first', false, true);
    saveSection('upload');
    saveDescription(1, true);

    accept(0, { id: submissionId, sections: { upload: { primary: 'first', files } } });
    expect(sentOperations()[1]).toEqual(['replace /sections/upload/primary', ...saveOfDescription(1)]);
  });

  it('should choose another primary file in the file dialog when the first one has just been switched off', () => {
    TestBed.inject(SectionUploadService).updateFilePrimaryBitstream(submissionId, 'upload', 'first');
    operationsBuilder.remove(upload.getPath('primary'));
    saveSection('upload');
    saveDescription(1, true);

    accept(0, { id: submissionId, sections: { upload: { primary: null, files } } });
    expect(sentOperations()).toEqual([['remove /sections/upload/primary'], ['add /sections/upload/primary', ...saveOfDescription(1)]]);
  });

  it('should keep a new primary file that is chosen while the delete of the old one waits', async () => {
    TestBed.inject(SectionUploadService).updateFilePrimaryBitstream(submissionId, 'upload', 'first');
    deleteFile(2);
    deleteFile(0);
    // Only the changes that are newer than the running save are kept
    await new Promise((resolve) => setTimeout(resolve, 5));
    operationsBuilder.replace(upload.getPath('primary'), 'second', true);
    saveSection('upload');

    accept(0);
    expect(sentOperations()).toEqual([deleteOfFile(2), ['replace /sections/upload/primary', ...deleteOfFile(0)]]);
  });

  it('should delete a file after a change to a collection with another form', () => {
    const collection = changeCollection();
    collection.collectionChange.subscribe(() => TestBed.inject(SubmissionService).resetSubmissionObject(
      newCollection.id, submissionId, 'self', cloneDeep(mockSubmissionDefinition), { upload: { primary: null, files } } as any, { metadata: {} } as any));
    deleteFile(0);

    accept(0);
    queueScheduler.schedule(() => submission$.next(createSuccessfulRemoteDataObject({ id: submissionId })));
    expect(sentOperations()).toEqual([changeOfCollection, deleteOfFile(0)]);
  });

  it('should have no primary file after the delete of a file that was chosen as primary just before', () => {
    operationsBuilder.add(upload.getPath('primary'), 'first', false, true);
    saveSection('upload');
    deleteFile(0);
    fixture.destroy();

    accept(0, { id: submissionId, sections: { upload: { primary: 'first', files } } });
    expect(uploadSection().primary).toBe('first');

    accept(1);
    expect(uploadSection().primary).toBeNull();
  });

  it('should finish the delete of a file and send the next save when the list of files is drawn again', () => {
    deleteFile(0);
    fixture.destroy();
    saveForm();

    accept(0);
    expect(filesInList().map(({ uuid }) => uuid)).toEqual(['second', 'third']);
    expect(sentOperations()).toEqual([deleteOfFile(0), saveOfTitle]);
  });

  it('should finish the save of a description and send the next save when the file dialog is closed', () => {
    const describedFile = { uuid: 'first', metadata: { 'dc.description': [{ value: 'New description' }] } };
    saveDescription(0);
    fixture.destroy();
    saveForm();

    accept(0, { id: submissionId, sections: { upload: { files: [describedFile, files[1], files[2]] } } });
    expect(filesInList()[0]).toEqual(describedFile);
    expect(sentOperations()).toEqual([saveOfDescription(0), saveOfTitle]);
  });

  it('should not put a deleted file back after a save that waits behind the delete', () => {
    saveForm();
    operationsBuilder.add(form.getPath('dc.type'), 'Text', true);
    saveSection('traditionalpageone');
    deleteFile(0);
    // The save before the delete sends this change too, so this save gets no answer of its own
    operationsBuilder.add(form.getPath('dc.contributor.author'), 'New author', true);
    saveSection('traditionalpageone');

    accept(0, { id: submissionId, sections: { upload: { files } } });
    accept(1, { id: submissionId, sections: { upload: { files } } });
    accept(2, { id: submissionId, sections: { upload: { files: files.slice(1) } } });
    expect(filesInList().map(({ uuid }) => uuid)).toEqual(['second', 'third']);
  });

  it('should keep the other files when the deleted one has already left the list', () => {
    deleteFile(0);
    // An upload of another file was answered first
    store.dispatch(new UpdateSectionDataAction(submissionId, 'upload', { files: files.slice(1) } as any, null, null));

    accept(0);
    expect(filesInList().map(({ uuid }) => uuid)).toEqual(['second', 'third']);
  });

  describe('when a file is uploaded while another one is being deleted', () => {
    const uploadedFile = { uuid: 'fourth', metadata: {} };
    const filesOnServer = [files[1], files[2], uploadedFile];

    function deleteAndUploadWith(save: () => void) {
      deleteFile(0);
      save();
      store.dispatch(new UpdateSectionDataAction(submissionId, 'upload', { files: [...files, uploadedFile] } as any, null, null));
      // The server prepared this answer before the upload
      accept(0, { id: submissionId, sections: { upload: { files: files.slice(1) } } });
    }

    it('should keep the uploaded file when the user goes to another section', () => {
      deleteAndUploadWith(() => store.dispatch(new SaveSubmissionFormAction(submissionId)));
      expect(filesInList()).toEqual(filesOnServer);
      expect(notificationsService.success).not.toHaveBeenCalled();
    });

    it('should keep the uploaded file and tell the user about the save when they click Save', () => {
      deleteAndUploadWith(() => store.dispatch(new SaveSubmissionFormAction(submissionId, true)));
      expect(filesInList()).toEqual(filesOnServer);

      submission$.next(createSuccessfulRemoteDataObject({ id: submissionId, sections: { upload: { files: filesOnServer } } }));
      expect(filesInList()).toEqual(filesOnServer);
      expect(notificationsService.success).toHaveBeenCalledTimes(1);
    });
  });

  it('should load the data of a section when an earlier save has sent its changes', async () => {
    saveTitle();
    saveSection('traditionalpageone');
    // Only the changes that are newer than the running save are kept
    await new Promise((resolve) => setTimeout(resolve, 5));
    operationsBuilder.replace(titlePath, 'Newer title', true);
    saveSection('traditionalpageone');

    accept(0);
    accept(1);
    submission$.next(createSuccessfulRemoteDataObject({ id: submissionId, sections: { upload: { files: files.slice(1) } } }));
    expect(filesInList()).toEqual(files.slice(1));
  });

  it('should not send a change of a file that is not in the list any more', () => {
    deleteFile(0);
    const file = deleteFile(0);
    const dialog = saveDescription(0);

    accept(0);
    expect(sentOperations()).toEqual([deleteOfFile(0)]);
    expect(file.processingDelete$.getValue()).toBeFalse();
    expect(dialog.isSaving).toBeFalse();
    expect(notificationsService.error).toHaveBeenCalledTimes(1);
  });

  [
    { name: 'the delete of a file', change: () => deleteFile(0) },
    { name: 'the new description of a file', change: () => saveDescription(0) },
    { name: 'the change of the collection', change: () => changeCollection() },
  ].forEach(({ name, change }) => {
    it(`should show an error when the user leaves before ${name} is sent`, () => {
      saveTitle();
      change();
      fixture.destroy();
      store.dispatch(new CancelSubmissionFormAction());

      accept(0);
      expect(sentOperations()).toEqual([saveOfTitle]);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
    });

    it(`should not show an error when the user leaves after ${name} is sent`, () => {
      change();
      fixture.destroy();
      store.dispatch(new CancelSubmissionFormAction());

      accept(0);
      submission$.next(createSuccessfulRemoteDataObject({ id: submissionId }));
      expect(notificationsService.error).not.toHaveBeenCalled();
    });
  });

  [
    { name: 'Save', action: new SaveSubmissionFormAction(submissionId, true) },
    { name: 'Save for later', action: new SaveForLaterSubmissionFormAction(submissionId) },
  ].forEach(({ name, action }) => {
    it(`should tell the user that ${name} is done and stay on the page they went to`, () => {
      const redirect = spyOn(TestBed.inject(SubmissionService), 'redirectToMyDSpace');
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(action);
      store.dispatch(new CancelSubmissionFormAction());

      accept(0, { id: submissionId, sections: { upload: { files } } });
      expect(notificationsService.success).toHaveBeenCalledTimes(1);
      expect(redirect).not.toHaveBeenCalled();
    });
  });

  [
    { name: 'Save', action: new SaveSubmissionFormAction(submissionId, true) },
    { name: 'Deposit', action: new SaveAndDepositSubmissionAction(submissionId) },
  ].forEach(({ name, action }) => {
    it(`should tell the user that the form is not complete when they leave after ${name} is sent`, () => {
      const deposit = spyOn(TestBed.inject(SubmissionService), 'depositSubmission');
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(action);
      store.dispatch(new CancelSubmissionFormAction());

      accept(0, { id: submissionId, sections: {}, errors: [{ message: 'error.validation.required', paths: ['/sections/license'] }] });
      expect(notificationsService.warning).toHaveBeenCalledTimes(1);
      expect(deposit).not.toHaveBeenCalled();
    });
  });

  it('should not deposit when the user leaves after Deposit is sent', () => {
    const deposit = spyOn(TestBed.inject(SubmissionService), 'depositSubmission');
    const handleError = spyOn(TestBed.inject(ErrorHandler), 'handleError');
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveAndDepositSubmissionAction(submissionId));
    store.dispatch(new CancelSubmissionFormAction());

    accept(0);
    expect(deposit).not.toHaveBeenCalled();
    expect(handleError).not.toHaveBeenCalled();
    expect(notificationsService.success).not.toHaveBeenCalled();
  });

  it('should not deposit when a change before Deposit fails before it is sent', () => {
    const deposit = spyOn(TestBed.inject(SubmissionService), 'depositSubmission');
    deleteFile(0);
    operationsService.inQueue(submissionId, () => { throw new Error('No files'); }).subscribe({ error: () => null });
    store.dispatch(new SaveAndDepositSubmissionAction(submissionId));

    accept(0);
    expect(deposit).not.toHaveBeenCalled();
    expect(notificationsService.error).toHaveBeenCalledTimes(1);
  });

  [
    { name: 'Save', action: new SaveSubmissionFormAction(submissionId, true) },
    { name: 'Save for later', action: new SaveForLaterSubmissionFormAction(submissionId) },
    { name: 'Deposit', action: new SaveAndDepositSubmissionAction(submissionId) },
  ].forEach(({ name, action }) => {
    it(`should show an error when the user leaves while ${name} waits for another save`, () => {
      deleteFile(0);
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(action);
      leave();

      accept(0);
      expect(sentOperations()).toEqual([deleteOfFile(0)]);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
    });
  });

  it('should not show an error when the user leaves while an automatic save waits for another save', () => {
    deleteFile(0);
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveSubmissionFormAction(submissionId));
    leave();

    accept(0);
    expect(sentOperations()).toEqual([deleteOfFile(0)]);
    expect(notificationsService.error).not.toHaveBeenCalled();
  });

  it('should close the file dialog without an error when the user leaves after its data are sent', () => {
    saveDescription(0);
    store.dispatch(new CancelSubmissionFormAction());

    accept(0, { id: submissionId, sections: { upload: { files } } });
    expect(activeModal.close).toHaveBeenCalled();
    expect(notificationsService.error).not.toHaveBeenCalled();
  });

  it('should save another submission at once, also when the user leaves it before the change of the first one is done', () => {
    deleteFile(0);
    leave();
    store.dispatch(new InitSubmissionFormAction('collection', nextSubmissionId, 'self', mockSubmissionDefinition, {}, { metadata: {} } as any, null));
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveSubmissionFormAction(nextSubmissionId, true));
    expect(sentOperations()).toEqual([deleteOfFile(0), saveOfTitle]);

    leave();
    accept(0);
    accept(1, { id: nextSubmissionId, sections: {} });
    expect(notificationsService.success).toHaveBeenCalledTimes(1);
  });

  it('should keep the refused changes of another submission when the older ones of the first one are saved later', () => {
    operationsBuilder.replace(titlePath, 'First title', true);
    store.dispatch(new SaveSubmissionFormAction(submissionId, true));
    leave();
    store.dispatch(new InitSubmissionFormAction('collection', nextSubmissionId, 'self', mockSubmissionDefinition, {}, { metadata: {} } as any, null));
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveSubmissionFormAction(nextSubmissionId, true));

    accept(0);
    refuse(1);
    store.dispatch(new SaveSubmissionFormAction(nextSubmissionId, true));
    expect(sentOperations()).toEqual([saveOfTitle, saveOfTitle, saveOfTitle]);
  });

  it('should not send the changes of another submission again when the older ones of the first one are refused', () => {
    operationsBuilder.replace(titlePath, 'First title', true);
    store.dispatch(new SaveSubmissionFormAction(submissionId, true));
    leave();
    store.dispatch(new InitSubmissionFormAction('collection', nextSubmissionId, 'self', mockSubmissionDefinition, {}, { metadata: {} } as any, null));
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveSubmissionFormAction(nextSubmissionId, true));

    refuse(0);
    accept(1, { id: nextSubmissionId, sections: {} });
    store.dispatch(new SaveSubmissionFormAction(nextSubmissionId, true));
    expect(sentOperations()).toEqual([saveOfTitle, saveOfTitle]);
  });

  describe('when the user leaves the submission and opens it again', () => {
    let deposit: jasmine.Spy;
    let redirect: jasmine.Spy;

    beforeEach(() => {
      deposit = spyOn(TestBed.inject(SubmissionService), 'depositSubmission').and.returnValue(new Subject<any>());
      redirect = spyOn(TestBed.inject(SubmissionService), 'redirectToMyDSpace');
    });

    function leaveAndReturn() {
      leave();
      store.dispatch(new InitSubmissionFormAction('collection', submissionId, 'self', mockSubmissionDefinition, { upload: { files } } as any, { metadata: {} } as any, null));
    }

    [
      { name: 'Save', action: new SaveSubmissionFormAction(submissionId, true) },
      { name: 'Save for later', action: new SaveForLaterSubmissionFormAction(submissionId) },
      { name: 'Deposit', action: new SaveAndDepositSubmissionAction(submissionId) },
    ].forEach(({ name, action }) => {
      it(`should show an error and not go on with ${name} that waited for another save, its changes are lost`, () => {
        deleteFile(0);
        operationsBuilder.replace(titlePath, 'New title', true);
        store.dispatch(action);
        leaveAndReturn();

        accept(0);
        submission$.next(createSuccessfulRemoteDataObject({ id: submissionId, sections: {} }));
        expect(sentOperations()).toEqual([deleteOfFile(0)]);
        expect(deposit).not.toHaveBeenCalled();
        expect(redirect).not.toHaveBeenCalled();
        expect(notificationsService.success).not.toHaveBeenCalled();
        expect(notificationsService.error).toHaveBeenCalledTimes(1);
      });

      it(`should show an error when the user clicks on ${name} after the return and leaves again too early`, () => {
        deleteFile(0);
        leaveAndReturn();
        operationsBuilder.replace(titlePath, 'New title', true);
        store.dispatch(action);
        leave();

        accept(0);
        expect(sentOperations()).toEqual([deleteOfFile(0)]);
        expect(notificationsService.error).toHaveBeenCalledTimes(1);
      });
    });

    [
      { name: 'the delete of a file', change: () => deleteFile(1) },
      { name: 'the new description of a file', change: () => saveDescription(1) },
      { name: 'the change of the collection', change: () => changeCollection() },
    ].forEach(({ name, change }) => {
      it(`should show an error when ${name} waited for another save`, () => {
        deleteFile(0);
        change();
        leaveAndReturn();

        accept(0);
        expect(sentOperations()).toEqual([deleteOfFile(0)]);
        expect(notificationsService.error).toHaveBeenCalledTimes(1);
      });
    });

    it('should deposit the changes made after the return when an earlier Deposit still waited', () => {
      deleteFile(0);
      store.dispatch(new SaveAndDepositSubmissionAction(submissionId));
      leaveAndReturn();
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(new SaveAndDepositSubmissionAction(submissionId));

      accept(0);
      accept(1);
      expect(sentOperations()).toEqual([deleteOfFile(0), saveOfTitle]);
      expect(deposit).toHaveBeenCalledTimes(1);
    });

    it('should go on with Save for later after the return when a change that waited before is dropped', () => {
      deleteFile(0);
      deleteFile(1);
      leaveAndReturn();
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(new SaveForLaterSubmissionFormAction(submissionId));

      accept(0);
      accept(1);
      expect(sentOperations()).toEqual([deleteOfFile(0), saveOfTitle]);
      expect(redirect).toHaveBeenCalledTimes(1);
    });

    [
      { name: 'Save for later', action: new SaveForLaterSubmissionFormAction(submissionId), next: () => redirect },
      { name: 'Deposit', action: new SaveAndDepositSubmissionAction(submissionId), next: () => deposit },
    ].forEach(({ name, action, next }) => {
      it(`should go on with ${name} after the return when a change that was sent before is refused`, () => {
        deleteFile(0);
        leaveAndReturn();
        operationsBuilder.replace(titlePath, 'New title', true);
        store.dispatch(action);

        refuse(0);
        accept(1);
        expect(sentOperations()).toEqual([deleteOfFile(0), saveOfTitle]);
        expect(next()).toHaveBeenCalledTimes(1);
      });
    });

    it('should show an error when the submission is deposited before a new Save is sent', () => {
      const deposit$ = new Subject<any>();
      deposit.and.returnValue(deposit$);
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(new SaveAndDepositSubmissionAction(submissionId));
      leaveAndReturn();
      operationsBuilder.replace(titlePath, 'Newer title', true);
      store.dispatch(new SaveSubmissionFormAction(submissionId, true));

      accept(0);
      queueScheduler.schedule(() => deposit$.next({}));
      expect(sentOperations()).toEqual([saveOfTitle]);
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
    });

    it('should tell the user about Save that was already sent', () => {
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(new SaveSubmissionFormAction(submissionId, true));
      leaveAndReturn();

      accept(0);
      expect(notificationsService.success).toHaveBeenCalledTimes(1);
    });

    it('should save the changes made after the return', () => {
      deleteFile(0);
      operationsBuilder.replace(titlePath, 'New title', true);
      store.dispatch(new SaveSubmissionFormAction(submissionId, true));
      leaveAndReturn();
      operationsBuilder.replace(titlePath, 'Newer title', true);
      store.dispatch(new SaveSubmissionFormAction(submissionId, true));

      accept(0);
      accept(1);
      expect(sentOperations()).toEqual([deleteOfFile(0), saveOfTitle]);
      expect(notificationsService.success).toHaveBeenCalledTimes(1);
    });
  });

  it('should not show an error when the user goes to another page while the collection is being changed', () => {
    const router: any = TestBed.inject(Router);
    (TestBed.inject(SubmissionService).retrieveSubmission as jasmine.Spy).and.callThrough();
    // The server knows only the submission of the page that the user has left
    Object.assign(TestBed.inject(SubmissionRestService), {
      getDataById: (linkName: string) => linkName === 'workspaceitems' ? of([{ id: submissionId }]) : throwError(() => new Error('Not found')),
    });
    changeCollection();
    fixture.destroy();
    store.dispatch(new CancelSubmissionFormAction());
    router.routerState.snapshot.url = '/mydspace';

    accept(0);
    expect(notificationsService.error).not.toHaveBeenCalled();
  });

  it('should send the delete of a file only when a running deposit fails', () => {
    const deposit$ = new Subject<any>();
    spyOn(TestBed.inject(SubmissionService), 'depositSubmission').and.returnValue(deposit$);
    operationsBuilder.replace(titlePath, 'New title', true);
    store.dispatch(new SaveAndDepositSubmissionAction(submissionId));
    deleteFile(0);

    accept(0);
    expect(sentOperations()).toEqual([saveOfTitle]);

    deposit$.error(new Error('Refused'));
    expect(sentOperations()).toEqual([saveOfTitle, deleteOfFile(0)]);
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

      it(`should not deposit without ${name}`, () => {
        const deposit = spyOn(TestBed.inject(SubmissionService), 'depositSubmission').and.returnValue(new Subject<any>());
        change();
        store.dispatch(new SaveAndDepositSubmissionAction(submissionId));

        refuse(0);
        expect(deposit).not.toHaveBeenCalled();
      });
    });

    it('should stay in the submission after Save for later', () => {
      const redirect = spyOn(TestBed.inject(SubmissionService), 'redirectToMyDSpace');
      deleteFile(0);
      store.dispatch(new SaveForLaterSubmissionFormAction(submissionId));

      refuse(0);
      expect(redirect).not.toHaveBeenCalled();
      expect(notificationsService.success).not.toHaveBeenCalled();
    });

    it('should still deposit another submission that is opened in the meantime', () => {
      const deposit = spyOn(TestBed.inject(SubmissionService), 'depositSubmission').and.returnValue(new Subject<any>());
      deleteFile(0);
      store.dispatch(new SaveAndDepositSubmissionAction(nextSubmissionId));

      refuse(0);
      expect(deposit).toHaveBeenCalledTimes(1);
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
