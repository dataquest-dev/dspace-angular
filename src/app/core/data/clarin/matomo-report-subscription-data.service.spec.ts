import { of } from 'rxjs';

import { getMockRemoteDataBuildService } from '../../../shared/mocks/remote-data-build.service.mock';
import { getMockRequestService } from '../../../shared/mocks/request.service.mock';
import { HALEndpointServiceStub } from '../../../shared/testing/hal-endpoint-service.stub';
import { MatomoReportSubscriptionDataService } from './matomo-report-subscription-data.service';

describe('MatomoReportSubscriptionDataService', () => {
  it('should always ask the server for the subscription, the cached answer is wrong after Subscribe', () => {
    const service = new MatomoReportSubscriptionDataService(
      getMockRequestService(), getMockRemoteDataBuildService(), null, new HALEndpointServiceStub('https://rest.test') as any);
    const findByHref = spyOn(service, 'findByHref').and.returnValue(of(null));

    service.getSubscriptionStatus('item-1').subscribe();

    expect(findByHref).toHaveBeenCalledWith(jasmine.anything(), false);
  });
});
