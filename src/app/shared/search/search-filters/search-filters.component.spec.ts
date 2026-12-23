/* eslint-disable max-classes-per-file */
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject } from 'rxjs';

import { APP_CONFIG } from '../../../../config/app-config.interface';
import { environment } from '../../../../environments/environment';
import { SearchService } from '../../../core/shared/search/search.service';
import { SearchFilterService } from '../../../core/shared/search/search-filter.service';
import { SEARCH_CONFIG_SERVICE } from '../../../my-dspace-page/my-dspace-configuration.service';
import { createSuccessfulRemoteDataObject$ } from '../../remote-data.utils';
import { SearchConfigurationServiceStub } from '../../testing/search-configuration-service.stub';
import { SearchFilterServiceStub } from '../../testing/search-filter-service.stub';
import { SearchServiceStub } from '../../testing/search-service.stub';
import { SearchFilterConfig } from '../models/search-filter-config.model';
import { SearchFilterComponent } from './search-filter/search-filter.component';
import { SearchFiltersComponent } from './search-filters.component';

@Component({
  selector: 'ds-search-filter',
  template: '',
})
class LoadedSearchFilterStubComponent implements OnInit {
  @Input() filter: SearchFilterConfig;
  @Input() scope: string;
  @Input() inPlaceSearch: boolean;
  @Input() refreshFilters: BehaviorSubject<boolean>;
  @Output() isVisibilityComputed = new EventEmitter<boolean>();

  ngOnInit(): void {
    this.isVisibilityComputed.emit(true);
  }
}

@Component({
  selector: 'ds-test-on-push-host',
  template: '<ds-base-search-filters [filters]="filters" currentConfiguration="default"></ds-base-search-filters>',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SearchFiltersComponent,
  ],
})
class OnPushHostComponent {
  filters = createSuccessfulRemoteDataObject$([
    Object.assign(new SearchFilterConfig(), { name: 'author' }),
    Object.assign(new SearchFilterConfig(), { name: 'subject' }),
  ]);
}

describe('SearchFiltersComponent', () => {
  let comp: SearchFiltersComponent;
  let fixture: ComponentFixture<SearchFiltersComponent>;

  let searchService: SearchServiceStub;
  let searchFilters: SearchFilterServiceStub;

  beforeEach(waitForAsync(() => {
    searchService = new SearchServiceStub();
    searchFilters = new SearchFilterServiceStub();

    TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        RouterModule.forRoot([]),
        NoopAnimationsModule,
        SearchFiltersComponent,
      ],
      providers: [
        { provide: SearchService, useValue: searchService },
        { provide: SEARCH_CONFIG_SERVICE, useValue: new SearchConfigurationServiceStub() },
        { provide: SearchFilterService, useValue: searchFilters },
        { provide: APP_CONFIG, useValue: environment },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).overrideComponent(SearchFiltersComponent, {
      set: { changeDetection: ChangeDetectionStrategy.Default },
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SearchFiltersComponent);
    comp = fixture.componentInstance; // SearchFiltersComponent test instance
    fixture.detectChanges();
  });

  describe('when the getSearchLink method is called', () => {
    beforeEach(() => {
      spyOn(searchService, 'getSearchLink');
      comp.getSearchLink();
    });

    it('should call getSearchLink on the searchService', () => {
      expect(searchService.getSearchLink).toHaveBeenCalled();
    });
  });

});

describe('SearchFiltersComponent with filter values already loaded', () => {
  let hostFixture: ComponentFixture<OnPushHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        RouterModule.forRoot([]),
        OnPushHostComponent,
      ],
      providers: [
        { provide: SearchService, useValue: new SearchServiceStub() },
        { provide: SEARCH_CONFIG_SERVICE, useValue: new SearchConfigurationServiceStub() },
        { provide: SearchFilterService, useValue: new SearchFilterServiceStub() },
        { provide: APP_CONFIG, useValue: environment },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).overrideComponent(SearchFiltersComponent, {
      remove: { imports: [SearchFilterComponent] },
      add: { imports: [LoadedSearchFilterStubComponent] },
    }).compileComponents();
  });

  beforeEach(() => {
    hostFixture = TestBed.createComponent(OnPushHostComponent);
  });

  it('should show the filters in the first render, without the placeholder', () => {
    hostFixture.detectChanges();

    expect(hostFixture.nativeElement.querySelector('ngx-skeleton-loader')).toBeNull();
    expect(hostFixture.nativeElement.querySelector('.visually-hidden')).toBeNull();
    expect(hostFixture.debugElement.queryAll(By.directive(LoadedSearchFilterStubComponent)).length).toBe(2);
  });
});
