import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';

import { APP_CONFIG } from '../../../../../config/app-config.interface';
import { environment } from '../../../../../environments/environment.test';
import { LinkService } from '../../../../core/cache/builders/link.service';
import { RemoteDataBuildService } from '../../../../core/cache/builders/remote-data-build.service';
import {
  SortDirection,
  SortOptions,
} from '../../../../core/cache/models/sort-options.model';
import { RequestService } from '../../../../core/data/request.service';
import { PaginationService } from '../../../../core/pagination/pagination.service';
import { RouteService } from '../../../../core/services/route.service';
import { HALEndpointService } from '../../../../core/shared/hal-endpoint.service';
import { SearchConfig } from '../../../../core/shared/search/search-filters/search-config.model';
import { ActivatedRouteStub } from '../../../testing/active-router.stub';
import { PaginationServiceStub } from '../../../testing/pagination-service.stub';
import { routeServiceStub } from '../../../testing/route-service.stub';
import { ComcolSearchSectionConfigurationService } from './comcol-search-section-configuration.service';

describe('ComcolSearchSectionConfigurationService', () => {
  const byScore: SortOptions = { field: 'score', direction: SortDirection.DESC };
  const byTitle: SortOptions = { field: 'dc.title', direction: SortDirection.ASC };
  const byDate: SortOptions = { field: 'dc.date.accessioned', direction: SortDirection.DESC };

  let route: ActivatedRouteStub;
  let service: ComcolSearchSectionConfigurationService;
  let searchConfig: SearchConfig;

  beforeEach(() => {
    route = new ActivatedRouteStub();
    TestBed.configureTestingModule({
      providers: [
        ComcolSearchSectionConfigurationService,
        { provide: RouteService, useValue: routeServiceStub },
        { provide: PaginationService, useValue: new PaginationServiceStub() },
        { provide: ActivatedRoute, useValue: route },
        { provide: LinkService, useValue: {} },
        { provide: HALEndpointService, useValue: {} },
        { provide: RequestService, useValue: {} },
        { provide: RemoteDataBuildService, useValue: {} },
        { provide: APP_CONFIG, useValue: environment },
      ],
    });
    service = TestBed.inject(ComcolSearchSectionConfigurationService);
    searchConfig = Object.assign(new SearchConfig(), {
      sortOptions: [{ name: 'score', sortOrder: 'desc' }, { name: 'dc.title', sortOrder: 'asc' }],
      defaultSortOption: { name: 'dc.date.accessioned', sortOrder: 'desc' },
    });
  });

  it('should start the plain list with the default sort of the server', () => {
    expect(service.getConfigurationSortOptions(searchConfig)).toEqual([byDate, byScore, byTitle]);
  });

  it('should not offer the default sort twice', () => {
    searchConfig.sortOptions.push({ name: 'dc.date.accessioned', sortOrder: 'desc' });

    expect(service.getConfigurationSortOptions(searchConfig)).toEqual([byDate, byScore, byTitle]);
  });

  it('should keep the order of the server when it has no default sort', () => {
    searchConfig.defaultSortOption = null;

    expect(service.getConfigurationSortOptions(searchConfig)).toEqual([byScore, byTitle]);
  });

  it('should keep the order of the server when the default sort has no field', () => {
    searchConfig.defaultSortOption = { name: null, sortOrder: 'desc' };

    expect(service.getConfigurationSortOptions(searchConfig)).toEqual([byScore, byTitle]);
  });

  it('should keep the best match first on the search page', () => {
    route.testData = { searchEnabled: true };

    expect(service.getConfigurationSortOptions(searchConfig)).toEqual([byScore, byTitle]);
  });
});
