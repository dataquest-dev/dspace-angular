import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import {
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import {
  BrowserModule,
  By,
} from '@angular/platform-browser';
import {
  ActivatedRoute,
  RouterModule,
} from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
  EMPTY,
  of,
} from 'rxjs';

import { AuthorizationDataService } from '../../../core/data/feature-authorization/authorization-data.service';
import { ItemDataService } from '../../../core/data/item-data.service';
import { VersionDataService } from '../../../core/data/version-data.service';
import { VersionHistoryDataService } from '../../../core/data/version-history-data.service';
import { Item } from '../../../core/shared/item.model';
import { Version } from '../../../core/shared/version.model';
import { VersionHistory } from '../../../core/shared/version-history.model';
import { WorkflowItemDataService } from '../../../core/submission/workflowitem-data.service';
import { WorkspaceitemDataService } from '../../../core/submission/workspaceitem-data.service';
import { NotificationsService } from '../../../shared/notifications/notifications.service';
import { createSuccessfulRemoteDataObject$ } from '../../../shared/remote-data.utils';
import { ActivatedRouteStub } from '../../../shared/testing/active-router.stub';
import { NotificationsServiceStub } from '../../../shared/testing/notifications-service.stub';
import { createPaginatedList } from '../../../shared/testing/utils.test';
import { ItemVersionsComponent } from '../item-versions.component';
import { ItemVersionsRowElementVersionComponent } from './item-versions-row-element-version.component';

describe('ItemVersionsRowElementVersionComponent', () => {
  let component: ItemVersionsRowElementVersionComponent;
  let fixture: ComponentFixture<ItemVersionsRowElementVersionComponent>;

  const versionHistory = Object.assign(new VersionHistory(), {
    id: '1',
    draftVersion: true,
  });

  const version = Object.assign(new Version(), {
    id: '1',
    version: 1,
    created: new Date(2020, 1, 1),
    summary: 'first version',
    versionhistory: createSuccessfulRemoteDataObject$(versionHistory),
    _links: {
      self: {
        href: 'version2-url',
      },
    },
  });

  versionHistory.versions = createSuccessfulRemoteDataObject$(createPaginatedList([version]));


  const item = Object.assign(new Item(), { // is a workspace item
    id: 'item-identifier-1',
    uuid: 'item-identifier-1',
    handle: '123456789/1',
    metadata: {
      'dc.title': [{ value: 'Version item title' }],
    },
    version: createSuccessfulRemoteDataObject$(version),
    _links: {
      self: {
        href: '/items/item-identifier-1',
      },
    },
  });

  version.item = createSuccessfulRemoteDataObject$(item);

  const versionHistoryServiceSpy = jasmine.createSpyObj('versionHistoryService', {
    getVersions: createSuccessfulRemoteDataObject$(createPaginatedList([version])),
    getVersionHistoryFromVersion$: of(versionHistory),
    getLatestVersionItemFromHistory$: of(item),
  });
  const authorizationServiceSpy = jasmine.createSpyObj('authorizationService', {
    isAuthorized: of(true),
  });
  const workspaceItemDataServiceSpy = jasmine.createSpyObj('workspaceItemDataService', {
    findByItem: EMPTY,
  });
  const workflowItemDataServiceSpy = jasmine.createSpyObj('workflowItemDataService', {
    findByItem: EMPTY,
  });
  const versionServiceSpy = jasmine.createSpyObj('versionService', {
    findById: EMPTY,
  });
  const itemDataServiceSpy = jasmine.createSpyObj('itemDataService', {
    delete: createSuccessfulRemoteDataObject$({}),
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), RouterModule.forRoot([
        { path: 'items/:id/edit/versionhistory', component: {} as any },
      ]), CommonModule, FormsModule, ReactiveFormsModule, BrowserModule, ItemVersionsComponent],
      providers: [
        { provide: NotificationsService, useValue: new NotificationsServiceStub() },
        { provide: AuthorizationDataService, useValue: authorizationServiceSpy },
        { provide: VersionHistoryDataService, useValue: versionHistoryServiceSpy },
        { provide: ItemDataService, useValue: itemDataServiceSpy },
        { provide: VersionDataService, useValue: versionServiceSpy },
        { provide: WorkspaceitemDataService, useValue: workspaceItemDataServiceSpy },
        { provide: WorkflowItemDataService, useValue: workflowItemDataServiceSpy },
        { provide: ActivatedRoute, useValue: new ActivatedRouteStub() },
      ],
    }).overrideComponent(ItemVersionsRowElementVersionComponent, {
      add: {
        schemas: [CUSTOM_ELEMENTS_SCHEMA],
      },
    }).compileComponents();

    fixture = TestBed.createComponent(ItemVersionsRowElementVersionComponent);
    component = fixture.componentInstance;

    component.version = version;
    component.itemVersion = version;
    component.item = item;
    component.displayActions = true;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it(`should display the item title in the correct column for version ${version.id}`, () => {
    const link = fixture.debugElement.query(By.css(`.left-column a`));
    expect(link.nativeElement.textContent).toContain('Version item title');
  });

  it('should display the untitled label when the version item has no title', () => {
    component.version = Object.assign(new Version(), version, {
      item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), item, { metadata: {} })),
    });
    fixture.detectChanges();
    const link = fixture.debugElement.query(By.css(`.left-column a`));
    expect(link.nativeElement.textContent.trim()).toEqual('dso.name.untitled');
  });

  it('should not link a draft when the server does not tell about it', () => {
    component.version = Object.assign(new Version(), version, {
      item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), item, { isArchived: false, isWithdrawn: false })),
    });
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('.left-column a'))).toBeNull();
    expect(fixture.debugElement.query(By.css('.left-column')).nativeElement.textContent).toContain('Version item title');
  });

  it('should link an older version which is not in the archive any more', () => {
    component.version = Object.assign(new Version(), version, {
      item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), item, {
        isArchived: false, isWithdrawn: false, metadata: { 'dc.date.accessioned': [{ value: '2026-01-01' }] },
      })),
    });
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('.left-column a'))).toBeTruthy();
  });

  it('should link a withdrawn version, which has no accession date for other users', () => {
    component.version = Object.assign(new Version(), version, {
      item: createSuccessfulRemoteDataObject$(Object.assign(new Item(), item, { isArchived: false, isWithdrawn: true, metadata: {} })),
    });
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('.left-column a'))).toBeTruthy();
  });

  it(`should displau an asterisk in the correct column for current version`, () => {
    const draft = fixture.debugElement.query(By.css(`.left-column`));
    expect(draft.nativeElement.textContent).toContain('*');
  });

  it('should display action buttons in the correct column if displayActions is true', () => {
    fixture.detectChanges();
    const actions = fixture.debugElement.query(By.css(`.right-column`));
    expect(actions).toBeTruthy();
  });

  describe('when deleting a version', () => {
    let deleteButton;

    beforeEach(() => {
      deleteButton = fixture.debugElement.queryAll(By.css('.version-row-element-delete'))[0].nativeElement;

      itemDataServiceSpy.delete.calls.reset();
    });

    describe('if confirmed via modal', () => {
      beforeEach(waitForAsync(() => {
        deleteButton.click();
        fixture.detectChanges();
        (document as any).querySelector('.modal-footer .confirm').click();
      }));

      it('should call ItemService.delete', () => {
        expect(itemDataServiceSpy.delete).toHaveBeenCalledWith(item.id);
      });
    });

    describe('if canceled via modal', () => {
      beforeEach(waitForAsync(() => {
        deleteButton.click();
        fixture.detectChanges();
        (document as any).querySelector('.modal-footer .cancel').click();
      }));

      it('should not call ItemService.delete', () => {
        expect(itemDataServiceSpy.delete).not.toHaveBeenCalled();
      });
    });
  });

});
