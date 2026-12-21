import { DSONameService } from '../../../../core/breadcrumbs/dso-name.service';
import { Collection } from '../../../../core/shared/collection.model';
import { Community } from '../../../../core/shared/community.model';
import { CollectionSearchResult } from '../../../object-collection/shared/collection-search-result.model';
import {
  createFailedRemoteDataObject$,
  createNoContentRemoteDataObject$,
  createSuccessfulRemoteDataObject$,
} from '../../../remote-data.utils';
import { createSidebarSearchListElementTests } from '../sidebar-search-list-element.component.spec';
import { CollectionSidebarSearchListElementComponent } from './collection-sidebar-search-list-element.component';

const object = Object.assign(new CollectionSearchResult(), {
  indexableObject: Object.assign(new Collection(), {
    id: 'test-collection',
    metadata: {
      'dc.title': [
        {
          value: 'title',
        },
      ],
      'dc.description.abstract': [
        {
          value: 'description',
        },
      ],
    },
  }),
});
const parent = Object.assign(new Community(), {
  id: 'test-community',
  metadata: {
    'dc.title': [
      {
        value: 'parent title',
      },
    ],
  },
});

describe('CollectionSidebarSearchListElementComponent',
  createSidebarSearchListElementTests(CollectionSidebarSearchListElementComponent, object, parent, 'parent title', 'title', 'description'),
);

describe('CollectionSidebarSearchListElementComponent parent title', () => {
  const createCommunity = (name: string) => Object.assign(new Community(), { metadata: { 'dc.title': [{ value: name }] } });

  // the parents of the collection, the nearest one first
  const getParentTitle = (...parents) => {
    const linkService: any = { resolveLink: (dso, { name }) => ({ [name]: parents.shift() }) };
    const component = new CollectionSidebarSearchListElementComponent(null, linkService, new DSONameService(null));
    component.dso = object.indexableObject;
    let title: string;
    component.getParentTitle().subscribe((value) => title = value);
    return title;
  };

  it('should contain all communities, the top one first', () => {
    expect(getParentTitle(
      createSuccessfulRemoteDataObject$(createCommunity('Sub')),
      createSuccessfulRemoteDataObject$(createCommunity('Top')),
      createNoContentRemoteDataObject$(),
    )).toEqual('Top > Sub');
  });

  it('should contain the communities below the one that cannot be loaded', () => {
    expect(getParentTitle(
      createSuccessfulRemoteDataObject$(createCommunity('Sub')),
      createFailedRemoteDataObject$('Forbidden', 403),
    )).toEqual('Sub');
  });
});
