import {
  EventEmitter,
  NO_ERRORS_SCHEMA,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import cloneDeep from 'lodash/cloneDeep';
import {
  of,
  Subject,
} from 'rxjs';

import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { RemoteData } from '../../core/data/remote-data';
import { EPersonDataService } from '../../core/eperson/eperson-data.service';
import { EPerson } from '../../core/eperson/models/eperson.model';
import { FormBuilderService } from '../../shared/form/builder/form-builder.service';
import { FormComponent } from '../../shared/form/form.component';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import {
  createFailedRemoteDataObject,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import { VarDirective } from '../../shared/utils/var.directive';
import { ProfilePageMetadataFormComponent } from './profile-page-metadata-form.component';

describe('ProfilePageMetadataFormComponent', () => {
  let component: ProfilePageMetadataFormComponent;
  let fixture: ComponentFixture<ProfilePageMetadataFormComponent>;

  let user;

  let epersonService;
  let patchResponse$: Subject<RemoteData<EPerson>>;
  let notificationsService;
  let translate;
  let configurationDataService;

  function init() {
    user = Object.assign(new EPerson(), {
      email: 'example@gmail.com',
      metadata: {
        'eperson.firstname': [
          {
            value: 'John',
            language: null,
          },
        ],
        'eperson.lastname': [
          {
            value: 'Doe',
            language: null,
          },
        ],
        'eperson.language': [
          {
            value: 'de',
            language: null,
          },
        ],
      },
    });

    patchResponse$ = new Subject();
    epersonService = jasmine.createSpyObj('epersonService', {
      patch: patchResponse$,
      // answers from the cache, before the server knows about the change
      update: createSuccessfulRemoteDataObject$(user),
    });
    notificationsService = jasmine.createSpyObj('notificationsService', {
      success: {},
      error: {},
      warning: {},
    });
    translate = {
      instant: () => 'translated',
      onLangChange: new EventEmitter(),
    };

    configurationDataService = jasmine.createSpyObj('ConfigurationDataService', {
      findByPropertyName: of({ payload: { value: 'test' } }),
    });

  }

  beforeEach(waitForAsync(() => {
    init();
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), RouterTestingModule.withRoutes([]), ProfilePageMetadataFormComponent, VarDirective],
      providers: [
        { provide: EPersonDataService, useValue: epersonService },
        { provide: TranslateService, useValue: translate },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: ConfigurationDataService, useValue: configurationDataService },
        FormBuilderService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ProfilePageMetadataFormComponent, {
        remove: { imports: [FormComponent] },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ProfilePageMetadataFormComponent);
    component = fixture.componentInstance;
    component.user = user;
    fixture.detectChanges();
  });

  it('should automatically fill in the user\'s email in the correct field', () => {
    expect(component.formGroup.get('email').value).toEqual(user.email);
  });

  it('should automatically fill the present metadata values and leave missing ones empty', () => {
    expect(component.formGroup.get('firstname').value).toEqual('John');
    expect(component.formGroup.get('lastname').value).toEqual('Doe');
    expect(component.formGroup.get('phone').value).toBeUndefined();
    expect(component.formGroup.get('language').value).toEqual('de');
  });

  describe('updateProfile', () => {
    describe('when no values changed', () => {
      let result;

      beforeEach(() => {
        result = component.updateProfile();
      });

      it('should return false', () => {
        expect(result).toEqual(false);
      });

      it('should not send a patch', () => {
        expect(epersonService.patch).not.toHaveBeenCalled();
      });
    });

    describe('when a form value changed', () => {
      let result;
      let newUser;

      beforeEach(() => {
        newUser = cloneDeep(user);
        newUser.metadata['eperson.firstname'][0].value = 'Johnny';
        setModelValue('firstname', 'Johnny');
        result = component.updateProfile();
      });

      it('should return true', () => {
        expect(result).toEqual(true);
      });

      it('should send the change to the server right away', () => {
        expect(epersonService.patch).toHaveBeenCalledOnceWith(newUser, [
          { op: 'replace', path: '/metadata/eperson.firstname/0/value', value: 'Johnny' },
        ]);
      });

      it('should show the success notification only after the server has answered', () => {
        expect(notificationsService.success).not.toHaveBeenCalled();

        patchResponse$.next(createSuccessfulRemoteDataObject(newUser));

        expect(notificationsService.success).toHaveBeenCalledTimes(1);
        expect(component.user).toEqual(newUser);
      });

      it('should show an error notification when the server refuses the change', () => {
        patchResponse$.next(createFailedRemoteDataObject());

        expect(notificationsService.success).not.toHaveBeenCalled();
        expect(notificationsService.error).toHaveBeenCalledTimes(1);
      });

      it('should enable the same form again after an error, so the user can try again', () => {
        const formGroup = component.formGroup;

        patchResponse$.next(createFailedRemoteDataObject());

        expect(component.formGroup).toBe(formGroup);
        expect(formGroup.get('firstname').enabled).toEqual(true);
        expect(formGroup.get('email').enabled).toEqual(false);
        expect(component.updateProfile()).toEqual(true);
        expect(epersonService.patch).toHaveBeenCalledTimes(2);
      });

      it('should not accept changes while the first request is running', () => {
        expect(component.formGroup.disabled).toEqual(true);
        expect(component.updateProfile()).toEqual(true);
        expect(epersonService.patch).toHaveBeenCalledTimes(1);
      });
    });
  });

  function setModelValue(id: string, value: string) {
    component.formModel.filter((model) => model.id === id).forEach((model) => (model as any).value = value);
  }
});
