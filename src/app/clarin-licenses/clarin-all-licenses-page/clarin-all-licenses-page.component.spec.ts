import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TranslateModule } from '@ngx-translate/core';
import {
  of,
  Subject,
} from 'rxjs';

import { ClarinLicenseDataService } from '../../core/data/clarin/clarin-license-data.service';
import { buildPaginatedList } from '../../core/data/paginated-list.model';
import { ClarinLicense } from '../../core/shared/clarin/clarin-license.model';
import { ClarinLicenseLabel } from '../../core/shared/clarin/clarin-license-label.model';
import { PageInfo } from '../../core/shared/page-info.model';
import { getMockThemeService } from '../../shared/mocks/theme-service.mock';
import {
  createFailedRemoteDataObject,
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject$,
} from '../../shared/remote-data.utils';
import {
  createdLicenseRD$,
  mockLicenseRD$,
} from '../../shared/testing/clarin-license-mock';
import { ThemeService } from '../../shared/theme-support/theme.service';
import { ClarinAllLicensesPageComponent } from './clarin-all-licenses-page.component';

@Component({
  template: '<ds-clarin-all-licenses-page />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ClarinAllLicensesPageComponent,
  ],
})
class OnPushHostComponent {}

describe('ClarinAllLicensesPageComponent', () => {
  let component: ClarinAllLicensesPageComponent;
  let fixture: ComponentFixture<ClarinAllLicensesPageComponent>;
  let clarinLicenseDataService: ClarinLicenseDataService;

  function licenseWithLabel(name: string, label: string): ClarinLicense {
    return Object.assign(new ClarinLicense(), {
      name,
      clarinLicenseLabel: Object.assign(new ClarinLicenseLabel(), { label }),
    });
  }

  beforeEach(async () => {
    clarinLicenseDataService = jasmine.createSpyObj('clarinLicenseService', {
      findAll: mockLicenseRD$,
      create: createdLicenseRD$,
      put: createdLicenseRD$,
      searchBy: mockLicenseRD$,
      getLinkPath: of(''),
    });

    await TestBed.configureTestingModule({
      imports: [
        ClarinAllLicensesPageComponent,
        TranslateModule.forRoot(),
      ],
      providers: [
        { provide: ClarinLicenseDataService, useValue: clarinLicenseDataService },
        { provide: ThemeService, useValue: getMockThemeService() },
        provideNoopAnimations(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClarinAllLicensesPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should list PUB licenses first and sort the rest by label', () => {
    (clarinLicenseDataService.findAll as jasmine.Spy).and.returnValue(
      createSuccessfulRemoteDataObject$(buildPaginatedList(new PageInfo(), [
        licenseWithLabel('res licence', 'RES'),
        licenseWithLabel('aca licence', 'ACA'),
        licenseWithLabel('pub licence', 'PUB'),
      ])));

    component.loadAllLicenses();

    expect(component.licensesRD$.value.map(license => license.name))
      .toEqual(['pub licence', 'aca licence', 'res licence']);
  });

  it('should stop showing the loading bar once the licences arrive', () => {
    component.isLoading$.next(true);

    component.loadAllLicenses();

    expect(component.isLoading$.value).toBeFalse();
  });

  it('should stop loading and show an error when the licences fail to load', () => {
    (clarinLicenseDataService.findAll as jasmine.Spy).and.returnValue(createFailedRemoteDataObject$('error', 500));

    component.loadAllLicenses();
    fixture.detectChanges();

    expect(component.isLoading$.value).toBeFalse();
    expect(fixture.nativeElement.querySelector('ds-loading')).toBeNull();
    expect(fixture.nativeElement.querySelector('ds-error')).not.toBeNull();
  });

  it('should show the error in an OnPush parent too', () => {
    const response$ = new Subject<any>();
    (clarinLicenseDataService.findAll as jasmine.Spy).and.returnValue(response$);
    const host = TestBed.createComponent(OnPushHostComponent);
    host.detectChanges();
    expect(host.nativeElement.querySelector('ds-loading')).not.toBeNull();

    response$.next(createFailedRemoteDataObject('error', 500));
    host.detectChanges();

    expect(host.nativeElement.querySelector('ds-loading')).toBeNull();
    expect(host.nativeElement.querySelector('ds-error')).not.toBeNull();
  });

  it('should deserialize a required info string into objects', () => {
    const license = Object.assign(new ClarinLicense(), { requiredInfo: 'NAME,ADDRESS' as any });

    const requiredInfo = component.getRequiredInfo(license);

    expect(requiredInfo.map(info => info.name)).toEqual(['NAME', 'ADDRESS']);
  });
});
