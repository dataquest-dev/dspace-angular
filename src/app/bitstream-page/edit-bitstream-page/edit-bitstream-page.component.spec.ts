import {
  ChangeDetectorRef,
  NO_ERRORS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import {
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import {
  DynamicFormControlModel,
  DynamicFormService,
} from '@ng-dynamic-forms/core';
import { TranslateModule } from '@ngx-translate/core';
import { Operation } from 'fast-json-patch';
import {
  BehaviorSubject,
  NEVER,
  Observable,
  of,
  Subject,
} from 'rxjs';
import { switchMap } from 'rxjs/operators';

import { DSONameService } from '../../core/breadcrumbs/dso-name.service';
import { BitstreamDataService } from '../../core/data/bitstream-data.service';
import { BitstreamFormatDataService } from '../../core/data/bitstream-format-data.service';
import { DSOChangeAnalyzer } from '../../core/data/dso-change-analyzer.service';
import { PrimaryBitstreamService } from '../../core/data/primary-bitstream.service';
import { RemoteData } from '../../core/data/remote-data';
import { RequestService } from '../../core/data/request.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { BitstreamFormat } from '../../core/shared/bitstream-format.model';
import { BitstreamFormatSupportLevel } from '../../core/shared/bitstream-format-support-level';
import { Bundle } from '../../core/shared/bundle.model';
import { Item } from '../../core/shared/item.model';
import { MetadataValueFilter } from '../../core/shared/metadata.models';
import { getEntityEditRoute } from '../../item-page/item-page-routing-paths';
import { hasValue } from '../../shared/empty.util';
import { getMockRequestService } from '../../shared/mocks/request.service.mock';
import {
  INotification,
  Notification,
} from '../../shared/notifications/models/notification.model';
import { NotificationType } from '../../shared/notifications/models/notification-type';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { createPaginatedList } from '../../shared/testing/utils.test';
import { FileSizePipe } from '../../shared/utils/file-size-pipe';
import { VarDirective } from '../../shared/utils/var.directive';
import { EditBitstreamPageComponent } from './edit-bitstream-page.component';

const infoNotification: INotification = new Notification('id', NotificationType.Info, 'info');
const warningNotification: INotification = new Notification('id', NotificationType.Warning, 'warning');
const errorNotification: INotification = new Notification('id', NotificationType.Error, 'error');
const successNotification: INotification = new Notification('id', NotificationType.Success, 'success');

let notificationsService: NotificationsService;
let formService: DynamicFormService;
let bitstreamService: jasmine.SpyObj<BitstreamDataService>;
let requestService: RequestService;
let primaryBitstreamService: PrimaryBitstreamService;
let bitstreamFormatService: BitstreamFormatDataService;
let dsoNameService: DSONameService;
let bitstream: Bitstream;
let bitstreamID: string;
let selectedFormat: BitstreamFormat;
let allFormats: BitstreamFormat[];
let router: Router;
let currentPrimary: string;
let differentPrimary: string;
let bundle;
let comp: EditBitstreamPageComponent;
let fixture: ComponentFixture<EditBitstreamPageComponent>;

describe('EditBitstreamPageComponent', () => {

  beforeEach(() => {
    bitstreamID = 'current-bitstream-id';
    currentPrimary = bitstreamID;
    differentPrimary = '12345-abcde-54321-edcba';

    allFormats = [
      Object.assign({
        id: '1',
        shortDescription: 'Unknown',
        description: 'Unknown format',
        supportLevel: BitstreamFormatSupportLevel.Unknown,
        mimetype: 'application/octet-stream',
        _links: {
          self: { href: 'format-selflink-1' },
        },
      }),
      Object.assign({
        id: '2',
        shortDescription: 'PNG',
        description: 'Portable Network Graphics',
        supportLevel: BitstreamFormatSupportLevel.Known,
        mimetype: 'image/png',
        _links: {
          self: { href: 'format-selflink-2' },
        },
      }),
      Object.assign({
        id: '3',
        shortDescription: 'GIF',
        description: 'Graphics Interchange Format',
        supportLevel: BitstreamFormatSupportLevel.Known,
        mimetype: 'image/gif',
        _links: {
          self: { href: 'format-selflink-3' },
        },
      }),
    ] as BitstreamFormat[];
    selectedFormat = allFormats[1];

    formService = Object.assign({
      createFormGroup: (fModel: DynamicFormControlModel[]) => {
        const controls = {};
        if (hasValue(fModel)) {
          fModel.forEach((controlModel) => {
            controls[controlModel.id] = new UntypedFormControl((controlModel as any).value);
          });
          return new UntypedFormGroup(controls);
        }
        return undefined;
      },
    });

    bitstreamFormatService = jasmine.createSpyObj('bitstreamFormatService', {
      findAll: createSuccessfulRemoteDataObject$(createPaginatedList(allFormats)),
    });

    notificationsService = jasmine.createSpyObj('notificationsService',
      {
        info: infoNotification,
        warning: warningNotification,
        success: successNotification,
        error: errorNotification,
      },
    );

    bundle = {
      _links: {
        primaryBitstream: {
          href: 'bundle-selflink',
        },
      },
      item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), {
        uuid: 'some-uuid',
        firstMetadataValue(keyOrKeys: string | string[], valueFilter?: MetadataValueFilter): string {
          return undefined;
        },
      })),
    };

    const result = createSuccessfulRemoteDataObject$(bundle);
    primaryBitstreamService = jasmine.createSpyObj('PrimaryBitstreamService',
      {
        put: result,
        create: result,
        delete: result,
      });

  });

  describe('EditBitstreamPageComponent no IIIF fields', () => {
    const changes: Operation[] = [{ op: 'replace', path: '/metadata/dc.title/0/value', value: 'New name' }];

    beforeEach(waitForAsync(() => {
      bundle = {
        _links: {
          primaryBitstream: {
            href: 'bundle-selflink',
          },
        },
        item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), {
          uuid: 'some-uuid',
          firstMetadataValue(keyOrKeys: string | string[], valueFilter?: MetadataValueFilter): string {
            return undefined;
          },
        })),
      };
      const bundleName = 'ORIGINAL';

      bitstream = Object.assign(new Bitstream(), {
        uuid: bitstreamID,
        id: bitstreamID,
        metadata: {
          'dc.description': [
            {
              value: 'Bitstream description',
            },
          ],
          'dc.title': [
            {
              value: 'Bitstream title',
            },
          ],
        },
        format: createSuccessfulRemoteDataObject$(selectedFormat),
        _links: {
          self: 'bitstream-selflink',
        },
        bundle: createSuccessfulRemoteDataObject$(bundle),
      });
      bitstreamService = jasmine.createSpyObj('bitstreamService', {
        findById: createSuccessfulRemoteDataObject$(bitstream),
        findByHref: createSuccessfulRemoteDataObject$(bitstream),
        update: createSuccessfulRemoteDataObject$(bitstream),
        updateFormat: createSuccessfulRemoteDataObject$(bitstream),
        commitUpdates: {},
        createPatchFromCache: of(changes),
        patch: createSuccessfulRemoteDataObject$(bitstream),
      });
      bitstreamFormatService = jasmine.createSpyObj('bitstreamFormatService', {
        findAll: createSuccessfulRemoteDataObject$(createPaginatedList(allFormats)),
      });
      dsoNameService = jasmine.createSpyObj('dsoNameService', {
        getName: bundleName,
      });
      requestService = getMockRequestService();

      TestBed.configureTestingModule({
        imports: [TranslateModule.forRoot(), RouterTestingModule, EditBitstreamPageComponent, FileSizePipe, VarDirective],
        providers: [
          { provide: NotificationsService, useValue: notificationsService },
          { provide: DynamicFormService, useValue: formService },
          {
            provide: ActivatedRoute,
            useValue: {
              data: of({ bitstream: createSuccessfulRemoteDataObject(bitstream) }),
              snapshot: { queryParams: {} },
            },
          },
          { provide: BitstreamDataService, useValue: bitstreamService },
          { provide: DSONameService, useValue: dsoNameService },
          { provide: BitstreamFormatDataService, useValue: bitstreamFormatService },
          { provide: PrimaryBitstreamService, useValue: primaryBitstreamService },
          { provide: RequestService, useValue: requestService },
          ChangeDetectorRef,
        ],
        schemas: [NO_ERRORS_SCHEMA],
      }).compileComponents();

    }));

    beforeEach(() => {
      fixture = TestBed.createComponent(EditBitstreamPageComponent);
      comp = fixture.componentInstance;
      fixture.detectChanges();
      router = TestBed.inject(Router);
      spyOn(router, 'navigate');
    });

    /** Fill in the first row of the form */
    const setNameAndPrimary = (fileName: string, primaryBitstream = true) =>
      comp.formGroup.patchValue({ fileNamePrimaryContainer: { fileName, primaryBitstream } });

    describe('on startup', () => {
      let rawForm;

      beforeEach(() => {
        rawForm = comp.formGroup.getRawValue();
      });

      it('should fill in the bitstream\'s title', () => {
        expect(rawForm.fileNamePrimaryContainer.fileName).toEqual(bitstream.name);
      });

      it('should fill in the bitstream\'s description', () => {
        expect(rawForm.descriptionContainer.description).toEqual(bitstream.firstMetadataValue('dc.description'));
      });

      it('should select the correct format', () => {
        expect(rawForm.formatContainer.selectedFormat).toEqual(selectedFormat.shortDescription);
      });

      it('should put the \"New Format\" input on invisible', () => {
        expect(comp.formLayout.newFormat.grid.host).toContain('invisible');
      });
      describe('when the bitstream is the primary bitstream on the bundle', () => {
        beforeEach(() => {
          (comp as any).primaryBitstreamUUID = currentPrimary;
          comp.setForm();
          rawForm = comp.formGroup.getRawValue();

        });
        it('should enable the primary bitstream toggle', () => {
          expect(rawForm.fileNamePrimaryContainer.primaryBitstream).toEqual(true);
        });
      });
      describe('when the bitstream is not the primary bitstream on the bundle', () => {
        beforeEach(() => {
          (comp as any).primaryBitstreamUUID = differentPrimary;
          comp.setForm();
          rawForm = comp.formGroup.getRawValue();
        });
        it('should disable the primary bitstream toggle', () => {
          expect(rawForm.fileNamePrimaryContainer.primaryBitstream).toEqual(false);
        });
      });
    });

    describe('when an unknown format is selected', () => {
      beforeEach(() => {
        comp.onChange({
          model: {
            id: 'selectedFormat',
            value: allFormats[0],
          },
        });
        comp.updateNewFormatLayout();
      });

      it('should remove the invisible class from the \"New Format\" input', () => {
        expect(comp.formLayout.newFormat.grid.host).not.toContain('invisible');
      });
    });

    describe('onSubmit', () => {
      describe('when the primaryBitstream changed', () => {
        describe('to the current bitstream', () => {
          beforeEach(() => {
            const rawValue = Object.assign(comp.formGroup.getRawValue(), { fileNamePrimaryContainer: { primaryBitstream: true } });
            spyOn(comp.formGroup, 'getRawValue').and.returnValue(rawValue);
          });

          describe('from a different primary bitstream', () => {
            beforeEach(() => {
              (comp as any).primaryBitstreamUUID = differentPrimary;
              comp.onSubmit();
            });

            it('should call put with the correct bitstream on the PrimaryBitstreamService', () => {
              expect(primaryBitstreamService.put).toHaveBeenCalledWith(jasmine.objectContaining({ uuid: currentPrimary }), bundle);
            });
          });

          describe('from no primary bitstream', () => {
            beforeEach(() => {
              (comp as any).primaryBitstreamUUID = null;
              comp.onSubmit();
            });

            it('should call create with the correct bitstream on the PrimaryBitstreamService', () => {
              expect(primaryBitstreamService.create).toHaveBeenCalledWith(jasmine.objectContaining({ uuid: currentPrimary }), bundle);
            });
          });
        });
        describe('to no primary bitstream', () => {
          beforeEach(() => {
            const rawValue = Object.assign(comp.formGroup.getRawValue(), { fileNamePrimaryContainer: { primaryBitstream: false } });
            spyOn(comp.formGroup, 'getRawValue').and.returnValue(rawValue);
          });

          describe('from the current bitstream', () => {
            beforeEach(() => {
              (comp as any).primaryBitstreamUUID = currentPrimary;
              comp.onSubmit();
            });

            it('should call delete on the PrimaryBitstreamService', () => {
              expect(primaryBitstreamService.delete).toHaveBeenCalledWith(jasmine.objectContaining(bundle));
            });
          });
        });
      });
      describe('when the primaryBitstream did not change', () => {
        describe('the current bitstream stayed the primary bitstream', () => {
          beforeEach(() => {
            const rawValue = Object.assign(comp.formGroup.getRawValue(), { fileNamePrimaryContainer: { primaryBitstream: true } });
            spyOn(comp.formGroup, 'getRawValue').and.returnValue(rawValue);
            (comp as any).primaryBitstreamUUID = currentPrimary;
            comp.onSubmit();
          });
          it('should not call anything on the PrimaryBitstreamService', () => {
            expect(primaryBitstreamService.put).not.toHaveBeenCalled();
            expect(primaryBitstreamService.delete).not.toHaveBeenCalled();
            expect(primaryBitstreamService.create).not.toHaveBeenCalled();
          });
        });

        describe('the bitstream was not and did not become the primary bitstream', () => {
          beforeEach(() => {
            const rawValue = Object.assign(comp.formGroup.getRawValue(), { fileNamePrimaryContainer: { primaryBitstream: false } });
            spyOn(comp.formGroup, 'getRawValue').and.returnValue(rawValue);
            (comp as any).primaryBitstreamUUID = differentPrimary;
            comp.onSubmit();
          });
          it('should not call anything on the PrimaryBitstreamService', () => {
            expect(primaryBitstreamService.put).not.toHaveBeenCalled();
            expect(primaryBitstreamService.delete).not.toHaveBeenCalled();
            expect(primaryBitstreamService.create).not.toHaveBeenCalled();
          });
        });
      });

      describe('when selected format hasn\'t changed', () => {
        beforeEach(() => {
          setNameAndPrimary('New name');
          comp.onSubmit();
        });

        it('should send the changes to the server', () => {
          expect(bitstreamService.patch).toHaveBeenCalledWith(jasmine.objectContaining({ uuid: bitstreamID }), changes as any);
        });

        it('should report the save, reload the file list of the item page and leave', () => {
          expect(notificationsService.success).toHaveBeenCalled();
          expect(requestService.setStaleByHrefSubstring).toHaveBeenCalledWith('metadatabitstreams/search/byHandle');
          expect(router.navigate).toHaveBeenCalled();
        });
      });

      describe('when selected format has changed', () => {
        beforeEach(() => {
          comp.onChange({
            model: {
              id: 'selectedFormat',
              value: allFormats[2],
            },
          });
          fixture.detectChanges();
          setNameAndPrimary('New name');
          comp.onSubmit();
        });

        it('should send the changes to the server', () => {
          expect(bitstreamService.patch).toHaveBeenCalledWith(jasmine.objectContaining({ uuid: bitstreamID }), changes as any);
        });

        it('should call updateFormat', () => {
          expect(bitstreamService.updateFormat).toHaveBeenCalled();
        });
      });
    });
    describe('when the server refuses a change', () => {
      const expectOnlyAnError = () => {
        expect(notificationsService.error).toHaveBeenCalledTimes(1);
        expect(notificationsService.success).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
      };

      it('should stay on the page when it is the name', () => {
        bitstreamService.patch.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        setNameAndPrimary('New name');
        comp.onSubmit();
        expectOnlyAnError();
      });

      it('should stay on the page when it is the format', () => {
        bitstreamService.updateFormat.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        comp.onChange({ model: { id: 'selectedFormat', value: allFormats[2] } });
        comp.onSubmit();
        expectOnlyAnError();
      });

      it('should stay on the page when it is the primary bitstream', () => {
        (primaryBitstreamService.create as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        (comp as any).primaryBitstreamUUID = null;
        const rawValue = Object.assign(comp.formGroup.getRawValue(), { fileNamePrimaryContainer: { primaryBitstream: true } });
        spyOn(comp.formGroup, 'getRawValue').and.returnValue(rawValue);
        comp.onSubmit();
        expectOnlyAnError();
      });

      it('should send only the new changes with the next save', () => {
        delete bitstream.metadata['dc.description'];
        const savedBitstream = Object.assign(new Bitstream(), bitstream, {
          metadata: {
            'dc.title': [{ value: 'New name', language: null, authority: null, confidence: -1, place: 0 }],
            'dc.description': [{ value: 'New description', language: null, authority: null, confidence: -1, place: 0 }],
          },
        });
        bitstreamService.patch.and.returnValue(createSuccessfulRemoteDataObject$(savedBitstream));
        bitstreamService.updateFormat.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        comp.onChange({ model: { id: 'selectedFormat', value: allFormats[2] } });
        setNameAndPrimary('New name');
        comp.formGroup.patchValue({ descriptionContainer: { description: 'New description' } });
        comp.onSubmit();

        bitstreamService.createPatchFromCache.and.callFake((object: Bitstream) => of(new DSOChangeAnalyzer<Bitstream>().diff(savedBitstream, object)));
        setNameAndPrimary('Newer name');
        comp.onSubmit();
        expect(bitstreamService.patch.calls.mostRecent().args[1]).toEqual([
          { op: 'replace', path: '/metadata/dc.title/0/value', value: 'Newer name' },
        ]);
      });

      it('should know the new primary bitstream when it can not be read again', () => {
        bitstreamService.findByHref.and.returnValue(createFailedRemoteDataObject$('Internal Server Error', 500));
        bitstreamService.patch.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        (comp as any).primaryBitstreamUUID = null;
        setNameAndPrimary('New name');
        comp.onSubmit();
        expect(primaryBitstreamService.create).toHaveBeenCalled();
        setNameAndPrimary('New name', false);
        comp.onSubmit();
        comp.onSubmit();
        expect(primaryBitstreamService.delete).toHaveBeenCalledTimes(1);
      });

      it('should not use an answer about the primary bitstream from before the last save', () => {
        // the server is not asked again while a request is on its way, unless the request is stale
        const lateAnswer$ = new Subject<RemoteData<Bitstream>>();
        const request$ = new BehaviorSubject<Observable<RemoteData<Bitstream>>>(lateAnswer$);
        bitstreamService.findByHref.and.returnValue(request$.pipe(switchMap((answer$) => answer$)));
        bitstreamService.patch.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        (comp as any).primaryBitstreamUUID = null;
        setNameAndPrimary('New name');
        comp.onSubmit();
        (requestService.setStaleByHrefSubstring as jasmine.Spy).withArgs(bundle._links.primaryBitstream.href).and.callFake(() => {
          request$.next(NEVER);
          return of(true);
        });
        setNameAndPrimary('New name', false);
        comp.onSubmit();
        expect(primaryBitstreamService.delete).toHaveBeenCalledTimes(1);

        lateAnswer$.next(createSuccessfulRemoteDataObject(bitstream));
        comp.onSubmit();
        expect(primaryBitstreamService.delete).toHaveBeenCalledTimes(1);
      });

      it('should not send the description of an unknown format when the file keeps a known one', () => {
        bitstreamService.updateFormat.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        comp.onChange({ model: { id: 'selectedFormat', value: allFormats[0] } });
        comp.formGroup.patchValue({ formatContainer: { newFormat: 'New description' } });
        comp.onSubmit();
        expect(bitstreamService.patch).not.toHaveBeenCalled();
      });

      it('should send the original format when it is selected again', () => {
        bitstreamService.patch.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        setNameAndPrimary('New name');
        comp.onChange({ model: { id: 'selectedFormat', value: allFormats[2] } });
        comp.onSubmit();
        comp.onChange({ model: { id: 'selectedFormat', value: selectedFormat } });
        comp.onSubmit();
        expect(bitstreamService.updateFormat.calls.mostRecent().args[1]).toEqual(selectedFormat);
      });
    });

    describe('while the changes are being saved', () => {
      let response$: Subject<RemoteData<Bitstream>>;

      beforeEach(() => {
        response$ = new Subject<RemoteData<Bitstream>>();
        bitstreamService.patch.and.returnValue(response$);
        setNameAndPrimary('New name');
        comp.onSubmit();
      });

      it('should not send them again', () => {
        comp.onSubmit();
        expect(bitstreamService.patch).toHaveBeenCalledTimes(1);

        response$.next(createSuccessfulRemoteDataObject(bitstream));
        comp.onSubmit();
        expect(bitstreamService.patch).toHaveBeenCalledTimes(1);
      });

      it('should disable the form until the server refuses them', () => {
        expect(comp.formGroup.disabled).toBeTrue();
        expect(comp.selectedFormatModel.readOnly).toBeTrue();
        response$.next(createFailedRemoteDataObject('Forbidden', 403));
        expect(comp.formGroup.enabled).toBeTrue();
        expect(comp.selectedFormatModel.readOnly).toBeFalse();

        comp.onSubmit();
        expect(bitstreamService.patch).toHaveBeenCalledTimes(2);
      });

      it('should not take back a user who left the page', () => {
        fixture.destroy();
        response$.next(createSuccessfulRemoteDataObject(bitstream));
        expect(notificationsService.success).toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
      });
    });

    it('should tell also a user who left the page that the primary bitstream was refused', () => {
      const response$ = new Subject<RemoteData<Bundle>>();
      (primaryBitstreamService.create as jasmine.Spy).and.returnValue(response$);
      (comp as any).primaryBitstreamUUID = null;
      comp.onSubmit();
      fixture.destroy();
      response$.next(createFailedRemoteDataObject('Forbidden', 403));
      expect(notificationsService.error).toHaveBeenCalledTimes(1);
      expect(notificationsService.success).not.toHaveBeenCalled();
    });

    it('should save the changes when the file can not be read again', () => {
      bitstreamService.createPatchFromCache.and.returnValue(NEVER);
      setNameAndPrimary('New name');
      comp.onSubmit();
      expect(bitstreamService.patch).toHaveBeenCalled();
    });

    it('should not send an empty change', () => {
      bitstreamService.createPatchFromCache.and.returnValue(of([]));
      comp.onSubmit();
      expect(bitstreamService.patch).not.toHaveBeenCalled();
      expect(notificationsService.success).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should save the name when the format is cleared', () => {
      comp.onChange({ model: { id: 'selectedFormat', value: undefined } });
      setNameAndPrimary('New name');
      comp.onSubmit();
      expect(bitstreamService.updateFormat).not.toHaveBeenCalled();
      expect(bitstreamService.patch).toHaveBeenCalled();
    });

    it('should create the form for a format without a MIME type', () => {
      comp.formGroup = undefined;
      bitstream.format = createSuccessfulRemoteDataObject$(Object.assign(new BitstreamFormat(), selectedFormat, { mimetype: null }));
      comp.setIiifStatus(bitstream);
      expect(comp.formGroup).toBeDefined();
    });

    describe('when the server removes the description of an unknown format with a new format', () => {
      let describedBitstream: Bitstream;

      beforeEach(() => {
        describedBitstream = Object.assign(new Bitstream(), bitstream, {
          metadata: { ...bitstream.metadata, 'dc.format': [{ value: 'Old description' }] },
        });
      });

      const saveFormat = (format: BitstreamFormat, newFormat: string) => {
        comp.onChange({ model: { id: 'selectedFormat', value: format } });
        comp.formGroup.patchValue({ formatContainer: { newFormat } });
        comp.onSubmit();
      };

      const expectNewDescription = () =>
        expect(bitstreamService.patch.calls.mostRecent()?.args[1]).toEqual([
          { op: 'add', path: '/metadata/dc.format', value: [jasmine.objectContaining({ value: 'New description' })] },
        ] as any);

      it('should send it again after the server refused the format', () => {
        bitstreamService.updateFormat.and.returnValue(createFailedRemoteDataObject$('Forbidden', 403));
        bitstreamService.patch.and.callFake((object: Bitstream) => createSuccessfulRemoteDataObject$(object));
        saveFormat(allFormats[0], 'New description');

        bitstreamService.updateFormat.and.returnValue(createSuccessfulRemoteDataObject$(bitstream));
        bitstreamService.patch.calls.reset();
        comp.onSubmit();
        expectNewDescription();
      });

      it('should add it to a file that had one before', () => {
        comp.bitstream = describedBitstream;
        saveFormat(allFormats[0], 'New description');
        expectNewDescription();
      });

      it('should not keep it for a known format', () => {
        comp.bitstream = describedBitstream;
        comp.originalFormat = allFormats[0];
        saveFormat(allFormats[2], 'Old description');
        expect(bitstreamService.updateFormat).toHaveBeenCalled();
        expect(bitstreamService.patch).not.toHaveBeenCalled();
      });
    });

    describe('when the cancel button is clicked', () => {
      it('should call navigateToItemEditBitstreams method', () => {
        spyOn(comp, 'navigateToItemEditBitstreams');
        comp.onCancel();
        expect(comp.navigateToItemEditBitstreams).toHaveBeenCalled();
      });
    });
    describe('when navigateToItemEditBitstreams is called', () => {
      it('should redirect to the item edit page on the bitstreams tab with the itemId from the component', () => {
        comp.itemId = 'some-uuid1';
        comp.navigateToItemEditBitstreams();
        expect(router.navigate).toHaveBeenCalledWith([getEntityEditRoute(null, 'some-uuid1'), 'bitstreams']);
      });

      it('should resolve itemId from bundle.item when query param is missing', () => {
        const mockItem = new Item();
        mockItem.uuid = 'resolved-uuid-456';
        const mockBundle = {
          item: createSuccessfulRemoteDataObject$(mockItem),
        };
        (comp as any).bundle = mockBundle;
        comp.itemId = undefined;
        comp.navigateToItemEditBitstreams();
        fixture.detectChanges();
        expect(router.navigate).toHaveBeenCalledWith([getEntityEditRoute(null, 'resolved-uuid-456'), 'bitstreams']);
      });
    });
  });

  describe('EditBitstreamPageComponent with IIIF fields', () => {

    const bundleName = 'ORIGINAL';

    beforeEach(waitForAsync(() => {

      bitstream = Object.assign(new Bitstream(), {
        metadata: {
          'dc.description': [
            {
              value: 'Bitstream description',
            },
          ],
          'dc.title': [
            {
              value: 'Bitstream title',
            },
          ],
          'iiif.label': [
            {
              value: 'chapter one',
            },
          ],
          'iiif.toc': [
            {
              value: 'chapter one',
            },
          ],
          'iiif.image.width': [
            {
              value: '2400',
            },
          ],
          'iiif.image.height': [
            {
              value: '2800',
            },
          ],
        },
        format: createSuccessfulRemoteDataObject$(allFormats[1]),
        _links: {
          self: 'bitstream-selflink',
        },
        bundle: createSuccessfulRemoteDataObject$({
          _links: {
            primaryBitstream: {
              href: 'bundle-selflink',
            },
          },
          item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), {
            uuid: 'some-uuid',
            firstMetadataValue(keyOrKeys: string | string[], valueFilter?: MetadataValueFilter): string {
              return 'True';
            },
          })),
        }),
      });
      bitstreamService = jasmine.createSpyObj('bitstreamService', {
        findById: createSuccessfulRemoteDataObject$(bitstream),
        findByHref: createSuccessfulRemoteDataObject$(bitstream),
        update: createSuccessfulRemoteDataObject$(bitstream),
        updateFormat: createSuccessfulRemoteDataObject$(bitstream),
        commitUpdates: {},
        patch: {},
      });

      dsoNameService = jasmine.createSpyObj('dsoNameService', {
        getName: bundleName,
      });

      TestBed.configureTestingModule({
        imports: [TranslateModule.forRoot(), RouterTestingModule, EditBitstreamPageComponent, FileSizePipe, VarDirective],
        providers: [
          { provide: NotificationsService, useValue: notificationsService },
          { provide: DynamicFormService, useValue: formService },
          {
            provide: ActivatedRoute,
            useValue: {
              data: of({ bitstream: createSuccessfulRemoteDataObject(bitstream) }),
              snapshot: { queryParams: {} },
            },
          },
          { provide: BitstreamDataService, useValue: bitstreamService },
          { provide: DSONameService, useValue: dsoNameService },
          { provide: BitstreamFormatDataService, useValue: bitstreamFormatService },
          { provide: RequestService, useValue: getMockRequestService() },
          { provide: PrimaryBitstreamService, useValue: primaryBitstreamService },
          ChangeDetectorRef,
        ],
        schemas: [NO_ERRORS_SCHEMA],
      }).compileComponents();
    }));

    beforeEach(() => {
      fixture = TestBed.createComponent(EditBitstreamPageComponent);
      comp = fixture.componentInstance;
      fixture.detectChanges();
      router = TestBed.inject(Router);
      spyOn(router, 'navigate');
    });

    describe('on startup', () => {
      let rawForm;

      beforeEach(() => {
        rawForm = comp.formGroup.getRawValue();
      });
      it('should set isIIIF to true', () => {
        expect(comp.isIIIF).toBeTrue();
      });
      it('should fill in the iiif label', () => {
        expect(rawForm.iiifLabelContainer.iiifLabel).toEqual('chapter one');
      });
      it('should fill in the iiif toc', () => {
        expect(rawForm.iiifTocContainer.iiifToc).toEqual('chapter one');
      });
      it('should fill in the iiif width', () => {
        expect(rawForm.iiifWidthContainer.iiifWidth).toEqual('2400');
      });
      it('should fill in the iiif height', () => {
        expect(rawForm.iiifHeightContainer.iiifHeight).toEqual('2800');
      });
    });
  });

  describe('ignore OTHERCONTENT bundle', () => {

    const bundleName = 'OTHERCONTENT';

    beforeEach(waitForAsync(() => {

      bitstream = Object.assign(new Bitstream(), {
        metadata: {
          'dc.description': [
            {
              value: 'Bitstream description',
            },
          ],
          'dc.title': [
            {
              value: 'Bitstream title',
            },
          ],
          'iiif.label': [
            {
              value: 'chapter one',
            },
          ],
          'iiif.toc': [
            {
              value: 'chapter one',
            },
          ],
          'iiif.image.width': [
            {
              value: '2400',
            },
          ],
          'iiif.image.height': [
            {
              value: '2800',
            },
          ],
        },
        format: createSuccessfulRemoteDataObject$(allFormats[2]),
        _links: {
          self: 'bitstream-selflink',
        },
        bundle: createSuccessfulRemoteDataObject$({
          _links: {
            primaryBitstream: {
              href: 'bundle-selflink',
            },
          },
          item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), {
            uuid: 'some-uuid',
            firstMetadataValue(keyOrKeys: string | string[], valueFilter?: MetadataValueFilter): string {
              return 'True';
            },
          })),
        }),
      });
      bitstreamService = jasmine.createSpyObj('bitstreamService', {
        findById: createSuccessfulRemoteDataObject$(bitstream),
        findByHref: createSuccessfulRemoteDataObject$(bitstream),
        update: createSuccessfulRemoteDataObject$(bitstream),
        updateFormat: createSuccessfulRemoteDataObject$(bitstream),
        commitUpdates: {},
        patch: {},
      });

      dsoNameService = jasmine.createSpyObj('dsoNameService', {
        getName: bundleName,
      });

      TestBed.configureTestingModule({
        imports: [TranslateModule.forRoot(), RouterTestingModule, EditBitstreamPageComponent, FileSizePipe, VarDirective],
        providers: [
          { provide: NotificationsService, useValue: notificationsService },
          { provide: DynamicFormService, useValue: formService },
          { provide: ActivatedRoute,
            useValue: {
              data: of({ bitstream: createSuccessfulRemoteDataObject(bitstream) }),
              snapshot: { queryParams: {} },
            },
          },
          { provide: BitstreamDataService, useValue: bitstreamService },
          { provide: DSONameService, useValue: dsoNameService },
          { provide: BitstreamFormatDataService, useValue: bitstreamFormatService },
          { provide: RequestService, useValue: getMockRequestService() },
          { provide: PrimaryBitstreamService, useValue: primaryBitstreamService },
          ChangeDetectorRef,
        ],
        schemas: [NO_ERRORS_SCHEMA],
      }).compileComponents();
    }));

    beforeEach(() => {
      fixture = TestBed.createComponent(EditBitstreamPageComponent);
      comp = fixture.componentInstance;
      fixture.detectChanges();
      router = TestBed.inject(Router);
      spyOn(router, 'navigate');
    });

    describe('EditBitstreamPageComponent with IIIF fields', () => {
      let rawForm;

      beforeEach(() => {
        rawForm = comp.formGroup.getRawValue();
      });

      it('should NOT set is IIIF to true', () => {
        expect(comp.isIIIF).toBeFalse();
      });
      it('should put the \"IIIF Label\" input not to be shown', () => {
        expect(rawForm.iiifLabelContainer).toBeFalsy();
      });
    });
  });

});
