import {
  Component,
  Input,
} from '@angular/core';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';

import { APP_CONFIG } from '../../../../../config/app-config.interface';
import { environment } from '../../../../../environments/environment.test';
import { Community } from '../../../../core/shared/community.model';
import { COMMUNITY } from '../../../../core/shared/community.resource-type';
import { createSuccessfulRemoteDataObject } from '../../../remote-data.utils';
import { ThemedSearchComponent } from '../../../search/themed-search.component';
import { ActivatedRouteStub } from '../../../testing/active-router.stub';
import { ComcolSearchSectionComponent } from './comcol-search-section.component';

@Component({
  selector: 'ds-search',
  template: '',
})
class SearchStubComponent {
  @Input() configuration: string;
  @Input() context: any;
  @Input() searchEnabled: boolean;
  @Input() showSidebar: boolean;
  @Input() showScopeSelector: boolean;
  @Input() hideScopeInUrl: boolean;
  @Input() renderOnServerSide: boolean;
  @Input() scope: string;
}

describe('ComcolSearchSectionComponent', () => {
  let component: ComcolSearchSectionComponent;
  let fixture: ComponentFixture<ComcolSearchSectionComponent>;

  let route: ActivatedRouteStub;

  beforeEach(async () => {
    route = new ActivatedRouteStub();
    route.parent = new ActivatedRouteStub({}, {
      dso: createSuccessfulRemoteDataObject(Object.assign(new Community(), { id: 'community-id', type: COMMUNITY.value })),
    });

    await TestBed.configureTestingModule({
      imports: [ComcolSearchSectionComponent],
      providers: [
        { provide: APP_CONFIG, useValue: environment },
        { provide: ActivatedRoute, useValue: route },
      ],
    })
      .overrideComponent(ComcolSearchSectionComponent, {
        remove: {
          imports: [ThemedSearchComponent],
        },
        add: {
          imports: [SearchStubComponent],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ComcolSearchSectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the item list on the server', () => {
    const search: SearchStubComponent = fixture.debugElement.query(By.directive(SearchStubComponent)).componentInstance;
    expect(search.scope).toEqual('community-id');
    expect(search.showSidebar).toBeTrue();
    expect(search.renderOnServerSide).toBeTrue();
  });
});
