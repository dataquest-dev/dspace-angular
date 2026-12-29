import { CommonModule } from '@angular/common';
import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';

import { ClarinLicenseLabelDataService } from '../../../../core/data/clarin/clarin-license-label-data.service';
import { buildPaginatedList } from '../../../../core/data/paginated-list.model';
import { PaginationService } from '../../../../core/pagination/pagination.service';
import { ClarinLicenseRequiredInfo } from '../../../../core/shared/clarin/clarin-license.resource-type';
import { ClarinLicenseLabel } from '../../../../core/shared/clarin/clarin-license-label.model';
import { PageInfo } from '../../../../core/shared/page-info.model';
import { HostWindowService } from '../../../../shared/host-window.service';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../../shared/remote-data.utils';
import { HostWindowServiceStub } from '../../../../shared/testing/host-window-service.stub';
import { PaginationServiceStub } from '../../../../shared/testing/pagination-service.stub';
import { DefineLicenseFormComponent } from './define-license-form.component';

describe('DefineLicenseFormComponent', () => {
  let component: DefineLicenseFormComponent;
  let fixture: ComponentFixture<DefineLicenseFormComponent>;

  let clarinLicenseLabelDataService: ClarinLicenseLabelDataService;
  let modalStub: NgbActiveModal;
  let sanitizerStub: DomSanitizer;

  beforeEach(async () => {
    clarinLicenseLabelDataService = jasmine.createSpyObj('clarinLicenseLabelService', {
      findAll: createSuccessfulRemoteDataObject$(buildPaginatedList(new PageInfo(), [
        Object.assign(new ClarinLicenseLabel(), {
          id: 1,
          label: 'exLL',
          title: 'exTTL',
          extended: true,
          icon: [new Blob(['blob string'], {
            type: 'text/plain',
          })],
          _links: {
            self: {
              href: 'url.ex.1',
            },
          },
        }),
        Object.assign(new ClarinLicenseLabel(), {
          id: 2,
          label: 'LLL',
          title: 'licenseLTTL',
          extended: false,
          icon: null,
          _links: {
            self: {
              href: 'url.ex.1',
            },
          },
        }),
      ])),
    });
    modalStub = jasmine.createSpyObj('modalService', ['close', 'open']);
    sanitizerStub = jasmine.createSpyObj('sanitizer', {
      bypassSecurityTrustUrl: null,
    });

    await TestBed.configureTestingModule({
      imports: [
        CommonModule,
        NoopAnimationsModule,
        ReactiveFormsModule,
        TranslateModule.forRoot(),
        RouterTestingModule.withRoutes([]),
        DefineLicenseFormComponent,
      ],
      providers: [
        { provide: ClarinLicenseLabelDataService, useValue: clarinLicenseLabelDataService },
        { provide: PaginationService, useValue: new PaginationServiceStub() },
        { provide: NgbActiveModal, useValue: modalStub },
        { provide: DomSanitizer, useValue: sanitizerStub },
        { provide: HostWindowService, useValue: new HostWindowServiceStub(0) },
      ],
    })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DefineLicenseFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    component = null;
    clarinLicenseLabelDataService = null;
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show the given title', () => {
    const title = fixture.nativeElement.querySelector('.modal-title');
    expect(title.textContent).toBe('clarin-license.define-license-form.form-name');

    fixture.componentRef.setInput('titleKey', 'clarin-license.button.edit-license');
    fixture.detectChanges();
    expect(title.textContent).toBe('clarin-license.button.edit-license');
  });

  it('should create clarinLicenseForm on init', () => {
    expect((component as any).clarinLicenseForm).not.toBeNull();
  });

  it('should load and assign extended and non extended clarin license labels options ' +
    'to the specific arrays on init',() => {
    expect((component as any).clarinLicenseLabelOptions).not.toBeNull();
    expect((component as any).extendedClarinLicenseLabelOptions).not.toBeNull();
    expect((component as any).clarinLicenseLabelOptions?.length).toBe(1);
    expect((component as any).extendedClarinLicenseLabelOptions?.length).toBe(1);
  });

  it('should show an error only when the license labels cannot be loaded', () => {
    expect(fixture.nativeElement.querySelector('ds-error')).toBeNull();

    (clarinLicenseLabelDataService.findAll as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$());
    fixture.destroy();
    fixture = TestBed.createComponent(DefineLicenseFormComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('ds-error')).not.toBeNull();
  });

  it('should have a label for every field', () => {
    const fields = Array.from<HTMLInputElement>(fixture.nativeElement.querySelectorAll('input, select'));

    expect(fields.length).toBeGreaterThan(5);
    expect(fields.filter((field) => !field.labels[0]?.textContent.trim()).map((field) => field.outerHTML)).toEqual([]);
  });

  it('should check a box when its text is clicked', () => {
    const checkbox: HTMLInputElement = fixture.nativeElement.querySelector('input[formArrayName="extendedClarinLicenseLabels"]');
    checkbox.labels[0].click();

    expect(checkbox.checked).toBeTrue();
    expect(component.clarinLicenseForm.value.extendedClarinLicenseLabels.map((label) => label.id)).toEqual([1]);
  });

  it('after clicking on submit button the active modal should call close function ' +
    'with clarinLicenseForm values', () => {
    (component as DefineLicenseFormComponent).submitForm();
    expect((component as any).activeModal.close).toHaveBeenCalledWith(
      (component as DefineLicenseFormComponent).clarinLicenseForm.value);
  });

  describe('when editing a license', () => {
    const label = Object.assign(new ClarinLicenseLabel(), { id: 1, label: 'exLL', title: 'exTTL', extended: true });
    const userName = Object.assign(new ClarinLicenseRequiredInfo(), { id: 0, name: 'NAME', value: 'User Name' });
    let labels$: Subject<any>;

    const openForm = () => {
      labels$ = new Subject<any>();
      (clarinLicenseLabelDataService.findAll as jasmine.Spy).and.returnValue(labels$);
      fixture.destroy();
      fixture = TestBed.createComponent(DefineLicenseFormComponent);
      component = fixture.componentInstance;
      component.extendedClarinLicenseLabels = [label];
      component.requiredInfo = [userName];
      fixture.detectChanges();
    };

    const expectSubmitted = (values: any) => {
      component.submitForm();
      expect(modalStub.close).toHaveBeenCalledOnceWith(jasmine.objectContaining(values));
    };

    it('should submit the current selection right after the form is opened', () => {
      openForm();

      expectSubmitted({ extendedClarinLicenseLabels: [label], requiredInfo: [userName] });
    });

    it('should keep the current selection when the labels are loaded late', fakeAsync(() => {
      openForm();
      tick(1000);
      labels$.next(createSuccessfulRemoteDataObject(buildPaginatedList(new PageInfo(), [label])));
      fixture.detectChanges();

      expectSubmitted({ extendedClarinLicenseLabels: [label], requiredInfo: [userName] });
    }));

    it('should change the selection by the checkboxes right after the form is opened', fakeAsync(() => {
      openForm();
      const checkboxes = fixture.nativeElement.querySelectorAll('input[type="checkbox"]');
      const nameIndex = component.requiredInfoOptions.findIndex((option) => option.name === 'NAME');
      const countryIndex = component.requiredInfoOptions.findIndex((option) => option.name === 'COUNTRY');

      checkboxes[nameIndex].click();
      checkboxes[countryIndex].click();
      tick(1000);

      expectSubmitted({ requiredInfo: [component.requiredInfoOptions[countryIndex]] });
    }));
  });
});
