import { of } from 'rxjs';

import { Collection } from '../../../core/shared/collection.model';
import { Community } from '../../../core/shared/community.model';
import { createSuccessfulRemoteDataObject$ } from '../../../shared/remote-data.utils';
import { createPaginatedList } from '../../../shared/testing/utils.test';
import { FilteredItemsComponent } from './filtered-items.component';

describe('FilteredItemsComponent', () => {
  it('should offer the collections of every entity type', () => {
    const community = Object.assign(new Community(), { uuid: 'community', metadata: { 'dc.title': [{ value: 'Community' }] } });
    const publications = Object.assign(new Collection(), {
      uuid: 'publications',
      metadata: { 'dc.title': [{ value: 'Publications' }], 'dspace.entity.type': [{ value: 'Publication' }] },
    });
    const corpora = Object.assign(new Collection(), { uuid: 'corpora', metadata: { 'dc.title': [{ value: 'Corpora' }] } });
    const communityService: any = { findAll: () => createSuccessfulRemoteDataObject$(createPaginatedList([community])) };
    const collectionService: any = {
      findByParent: () => createSuccessfulRemoteDataObject$(createPaginatedList([publications, corpora])),
    };
    const translateService: any = { stream: (key: string) => of(key) };
    const component = new FilteredItemsComponent(communityService, collectionService, null, null, translateService,
      null, null, null, null);

    component.loadCollections();

    expect(component.collections.map((option) => option.id)).toEqual(['', 'community', 'publications', 'corpora']);
  });
});
