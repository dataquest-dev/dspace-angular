import {
  of,
  Subject,
  throwError,
} from 'rxjs';

import { Collection } from '../../../core/shared/collection.model';
import { Community } from '../../../core/shared/community.model';
import {
  createFailedRemoteDataObject$,
  createSuccessfulRemoteDataObject,
  createSuccessfulRemoteDataObject$,
} from '../../../shared/remote-data.utils';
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

  it('should list each collection under its own community when the answers come in another order', () => {
    const arts = Object.assign(new Community(), { uuid: 'arts', metadata: { 'dc.title': [{ value: 'Arts' }] } });
    const science = Object.assign(new Community(), { uuid: 'science', metadata: { 'dc.title': [{ value: 'Science' }] } });
    const paintings = Object.assign(new Collection(), { uuid: 'paintings', metadata: { 'dc.title': [{ value: 'Paintings' }] } });
    const physics = Object.assign(new Collection(), { uuid: 'physics', metadata: { 'dc.title': [{ value: 'Physics' }] } });
    const answers = { arts: new Subject<any>(), science: new Subject<any>() };
    const communityService: any = { findAll: () => createSuccessfulRemoteDataObject$(createPaginatedList([arts, science])) };
    const collectionService: any = { findByParent: (uuid: string) => answers[uuid] };
    const translateService: any = { stream: (key: string) => of(key) };
    const component = new FilteredItemsComponent(communityService, collectionService, null, null, translateService,
      null, null, null, null);

    component.loadCollections();
    answers.science.next(createSuccessfulRemoteDataObject(createPaginatedList([physics])));
    answers.arts.next(createSuccessfulRemoteDataObject(createPaginatedList([paintings])));

    expect(component.collections.map((option) => option.id)).toEqual(['', 'arts', 'paintings', 'science', 'physics']);
  });

  it('should still list the other communities when the collections of some cannot be loaded', () => {
    const arts = Object.assign(new Community(), { uuid: 'arts', metadata: { 'dc.title': [{ value: 'Arts' }] } });
    const music = Object.assign(new Community(), { uuid: 'music', metadata: { 'dc.title': [{ value: 'Music' }] } });
    const science = Object.assign(new Community(), { uuid: 'science', metadata: { 'dc.title': [{ value: 'Science' }] } });
    const physics = Object.assign(new Collection(), { uuid: 'physics', metadata: { 'dc.title': [{ value: 'Physics' }] } });
    const communityService: any = { findAll: () => createSuccessfulRemoteDataObject$(createPaginatedList([arts, music, science])) };
    const answers = {
      arts: throwError(() => new Error('no endpoint')),
      music: createFailedRemoteDataObject$('Internal Server Error', 500),
      science: createSuccessfulRemoteDataObject$(createPaginatedList([physics])),
    };
    const collectionService: any = { findByParent: (uuid: string) => answers[uuid] };
    const translateService: any = { stream: (key: string) => of(key) };
    const component = new FilteredItemsComponent(communityService, collectionService, null, null, translateService,
      null, null, null, null);

    component.loadCollections();

    expect(component.collections.map((option) => option.id)).toEqual(['', 'arts', 'music', 'science', 'physics']);
    expect(component.loadingCollections$.value).toBeFalse();
  });
});
