import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';

import { PaginationService } from '../../../core/pagination/pagination.service';
import { ActivatedRouteStub } from '../../testing/active-router.stub';
import { PaginationServiceStub } from '../../testing/pagination-service.stub';
import { RouterStub } from '../../testing/router.stub';
import { EnumKeysPipe } from '../../utils/enum-keys-pipe';
import { StartsWithDateComponent } from './starts-with-date.component';

describe('StartsWithDateComponent', () => {
  let comp: StartsWithDateComponent;
  let fixture: ComponentFixture<StartsWithDateComponent>;

  let route: ActivatedRouteStub;
  let paginationService: PaginationServiceStub;
  let router: RouterStub;

  const options = [2019, 2018, 2017, 2016, 2015];

  beforeEach(waitForAsync(async () => {
    route = new ActivatedRouteStub();
    router = new RouterStub();
    paginationService = new PaginationServiceStub();

    await TestBed.configureTestingModule({
      imports: [CommonModule, RouterTestingModule.withRoutes([]), TranslateModule.forRoot(), NgbModule, StartsWithDateComponent, EnumKeysPipe],
      providers: [
        { provide: ActivatedRoute, useValue: route },
        { provide: PaginationService, useValue: paginationService },
        { provide: Router, useValue: router },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(StartsWithDateComponent);
    comp = fixture.componentInstance;
    comp.paginationId = 'page-id';
    comp.startsWithOptions = options;
    fixture.detectChanges();
  });

  it('should create a FormGroup containing a startsWith FormControl', () => {
    expect(comp.formData.value.startsWith).toBeDefined();
  });

  it('should render the date label outside the input group', () => {
    const group: HTMLElement = fixture.nativeElement.querySelector('.input-group');
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[name="startsWith"]');
    const label: HTMLLabelElement = fixture.nativeElement.querySelector('label[for="' + input.id + '"]');

    // Bootstrap 5 squares off any .input-group child that is not the first one
    expect(label).toBeTruthy();
    expect(group.contains(label)).toBeFalse();
    expect(group.firstElementChild).toBe(input);
  });

  describe('when selecting the first option in the year dropdown', () => {
    let select;

    beforeEach(() => {
      select = fixture.debugElement.query(By.css('select#year-select')).nativeElement;
      select.value = select.options[0].value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    });

    it('should set startsWith to undefined', () => {
      expect(comp.startsWith).toBeUndefined();
    });

    it('should not add a startsWith query parameter', () => {
      route.queryParams.subscribe((params) => {
        expect(params.startsWith).toBeUndefined();
      });
    });
  });

  describe('when selecting the second option in the year dropdown', () => {
    let select;
    let input;
    let expectedValue;

    beforeEach(() => {
      expectedValue = '' + options[0];

      select = fixture.debugElement.query(By.css('select#year-select')).nativeElement;
      input = fixture.debugElement.query(By.css('input')).nativeElement;
      select.value = select.options[1].value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    });

    it('should set startsWith to the correct value', () => {
      expect(comp.startsWith).toEqual(expectedValue);
    });

    it('should add a startsWith query parameter', () => {
      expect(paginationService.updateRoute).toHaveBeenCalledWith('page-id', { page: 1 }, { startsWith: expectedValue }, undefined, { queryParamsHandling: '' });
    });

    it('should automatically fill in the input field', () => {
      expect(input.value).toEqual(expectedValue);
    });

    describe('and selecting the first option in the month dropdown', () => {
      let monthSelect;

      beforeEach(() => {
        monthSelect = fixture.debugElement.query(By.css('select#month-select')).nativeElement;
        monthSelect.value = monthSelect.options[0].value;
        monthSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
      });

      it('should set startsWith to the correct value', () => {
        expect(comp.startsWith).toEqual(expectedValue);
      });

      it('should add a startsWith query parameter', () => {
        expect(paginationService.updateRoute).toHaveBeenCalledWith('page-id', { page: 1 }, { startsWith: expectedValue }, undefined, { queryParamsHandling: '' });
      });

      it('should automatically fill in the input field', () => {
        expect(input.value).toEqual(expectedValue);
      });
    });

    describe('and selecting the second option in the month dropdown', () => {
      let monthSelect;

      beforeEach(() => {
        expectedValue = `${options[0]}-01`;
        monthSelect = fixture.debugElement.query(By.css('select#month-select')).nativeElement;
        monthSelect.value = monthSelect.options[1].value;
        monthSelect.dispatchEvent(new Event('change'));
        fixture.detectChanges();
      });

      it('should set startsWith to the correct value', () => {
        expect(comp.startsWith).toEqual(expectedValue);
      });

      it('should add a startsWith query parameter', () => {
        expect(paginationService.updateRoute).toHaveBeenCalledWith('page-id', { page: 1 }, { startsWith: expectedValue }, undefined, { queryParamsHandling: '' });
      });

      it('should automatically fill in the input field', () => {
        expect(input.value).toEqual(expectedValue);
      });
    });
  });

  describe('when filling in the input form', () => {
    let form;
    const expectedValue = '2015';

    beforeEach(() => {
      form = fixture.debugElement.query(By.css('form'));
      comp.formData.value.startsWith = expectedValue;
      form.triggerEventHandler('ngSubmit', null);
      fixture.detectChanges();
    });

    it('should set startsWith to the correct value', () => {
      expect(comp.startsWith).toEqual(expectedValue);
    });

    it('should add a startsWith query parameter', () => {
      expect(paginationService.updateRoute).toHaveBeenCalledWith('page-id', { page: 1 }, { startsWith: expectedValue }, undefined, { queryParamsHandling: '' });
    });
  });

  describe('when the address has a startsWith', () => {
    const month = () => fixture.nativeElement.querySelector('#month-select').value;
    const input = () => fixture.nativeElement.querySelector('input[name="startsWith"]').value;

    beforeEach(() => {
      route.testParams = { startsWith: '2018-03' };
      fixture.detectChanges();
    });

    it('should show it', () => {
      expect(comp.startsWithYear).toBe(2018);
      expect(month()).toBe('march');
      expect(input()).toBe('2018-03');
      expect(comp.formData.value.startsWith).toBe('2018-03');
    });

    it('should forget it when it leaves the address', () => {
      route.testParams = {};
      fixture.detectChanges();

      expect(comp.startsWithYear).toBeUndefined();
      expect(month()).toBe('none');
      expect(input()).toBe('');
      expect(comp.formData.value.startsWith).toBeFalsy();
    });

    it('should forget the month when only the year stays', () => {
      route.testParams = { startsWith: '2018' };
      fixture.detectChanges();

      expect(month()).toBe('none');
      expect(input()).toBe('2018');
    });
  });

  it('should keep a month selected before the year', () => {
    comp.startsWithMonth = 'march';
    route.testParams = { page: 1 };

    expect(comp.startsWithMonth).toBe('march');
  });

});
