import { CommonModule } from '@angular/common';
import {
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Router,
  RouterLink,
} from '@angular/router';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import isEqual from 'lodash/isEqual';
import {
  BehaviorSubject,
  combineLatest,
  Subscription,
} from 'rxjs';
import {
  distinctUntilChanged,
  filter,
  map,
  switchMap,
  take,
} from 'rxjs/operators';

import { getCollectionPageRoute } from '../../collection-page/collection-page-routing-paths';
import { getCommunityPageRoute } from '../../community-page/community-page-routing-paths';
import { SortOptions } from '../../core/cache/models/sort-options.model';
import { HandleDataService } from '../../core/data/handle-data.service';
import { PaginatedList } from '../../core/data/paginated-list.model';
import { RemoteData } from '../../core/data/remote-data';
import { DeleteRequest } from '../../core/data/request.models';
import { RequestService } from '../../core/data/request.service';
import { Handle } from '../../core/handle/handle.model';
import {
  COLLECTION,
  COMMUNITY,
  INVALID_RESOURCE_TYPE_ID,
  ITEM,
  SITE,
  SUCCESSFUL_RESPONSE_START_CHAR,
} from '../../core/handle/handle.resource-type';
import { HandleResourceTypeIdSerializer } from '../../core/handle/HandleResourceTypeIdserializer';
import { PaginationService } from '../../core/pagination/pagination.service';
import { getFirstCompletedRemoteData } from '../../core/shared/operators';
import { getEntityPageRoute } from '../../item-page/item-page-routing-paths';
import { BtnDisabledDirective } from '../../shared/btn-disabled.directive';
import {
  isEmpty,
  isNotEmpty,
} from '../../shared/empty.util';
import { ThemedLoadingComponent } from '../../shared/loading/themed-loading.component';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { PaginationComponentOptions } from '../../shared/pagination/pagination-component-options.model';
import { VarDirective } from '../../shared/utils/var.directive';
import {
  getHandleTableModulePath,
  HANDLE_TABLE_EDIT_HANDLE_PATH,
  HANDLE_TABLE_NEW_HANDLE_PATH,
} from '../handle-page-routing-paths';
import {
  defaultPagination,
  defaultSortConfiguration,
} from './handle-table-pagination';

/**
 * Constants for converting the searchQuery for the server
 */
export const HANDLE_SEARCH_OPTION = 'handle';
export const URL_SEARCH_OPTION = 'url';
export const RESOURCE_TYPE_SEARCH_OPTION = 'resourceTypeId';

/**
 * The component which contains the Handle table and search panel for filtering the handles.
 */
@Component({

  imports: [BtnDisabledDirective,
    CommonModule,
    FormsModule,
    NgbDropdownModule,
    PaginationComponent,
    RouterLink,
    ThemedLoadingComponent,
    TranslateModule, VarDirective],
  selector: 'ds-handle-table',
  templateUrl: './handle-table.component.html',
  styleUrls: ['./handle-table.component.scss'],
})
export class HandleTableComponent implements OnInit, OnDestroy {

  constructor(private handleDataService: HandleDataService,
              private paginationService: PaginationService,
              public router: Router,
              private requestService: RequestService,
              private translateService: TranslateService,
              private notificationsService: NotificationsService) {
  }

  /**
   * The list of Handle object as BehaviorSubject object
   */
  handlesRD$: BehaviorSubject<RemoteData<PaginatedList<Handle>>> = new BehaviorSubject<RemoteData<PaginatedList<Handle>>>(null);

  /**
   * The amount of versions to display per page
   */
  pageSize = 10;

  /**
   * The page options to use for fetching the versions
   * Start at page 1 and always use the set page size
   */
  options: PaginationComponentOptions;

  /**
   * The configuration which is send to the server with search request.
   */
  sortConfiguration: SortOptions;

  /**
   * The value typed in the search panel.
   */
  searchQuery = '';

  /**
   * Filter the handles based on this column.
   */
  searchOption: string;

  /**
   * String value of the `Handle` search option. This value is loaded from the `en.json5`.
   */
  handleOption: string;

  /**
   * String value of the `Internal` search option. This value is loaded from the `en.json5`.
   */
  internalOption: string;

  /**
   * String value of the `Resource type` search option. This value is loaded from the `en.json5`.
   */
  resourceTypeOption: string;

  /**
   * If the request isn't processed show to loading bar.
   */
  isLoading = false;

  /**
   * The handle redirection link.
   */
  handleRoute: string;

  /**
   * The new handle redirection link.
   */
  newHandlePath = HANDLE_TABLE_NEW_HANDLE_PATH;

  /**
   * The edit handle redirection link.
   */
  editHandlePath = HANDLE_TABLE_EDIT_HANDLE_PATH;

  /**
   * The handle which is selected in the handle table.
   */
  selectedHandle = null;

  /**
   * The running load of the table rows. A new load cancels it, so an older response cannot overwrite newer rows.
   */
  private handlesSub: Subscription;

  /**
   * Whether the server is deleting a handle. Another delete must wait until it answers.
   */
  isDeleting = false;

  /**
   * The load of the table that was asked for during a delete.
   */
  private loadAfterDelete: { resetPage: boolean } = null;

  /**
   * The wait for the answer of a delete. It stops with the component.
   */
  private deleteSub: Subscription;

  ngOnInit(): void {
    this.handleRoute = getHandleTableModulePath();
    this.initializePaginationOptions();
    this.initializeSortingOptions();
    this.getAllHandles();

    this.handleOption = this.translateService.instant('handle-table.table.handle');
    this.internalOption = this.translateService.instant('handle-table.table.internal');
    this.resourceTypeOption = this.translateService.instant('handle-table.table.resource-type');
  }

  ngOnDestroy(): void {
    this.handlesSub?.unsubscribe();
    this.deleteSub?.unsubscribe();
  }

  /**
   * Load all handles based on the pagination and sorting options.
   */
  getAllHandles(resetPage = false) {
    if (this.isDeleting) {
      // The server could still answer with the deleted handle, so the table is loaded when the delete ends
      this.loadAfterDelete = { resetPage };
      return;
    }
    this.handlesRD$ = new BehaviorSubject<RemoteData<PaginatedList<Handle>>>(null);
    this.isLoading = true;

    // load the current pagination and sorting options
    const currentPagination$ = this.getCurrentPagination();
    const currentSort$ = this.getCurrentSort();

    this.handlesSub?.unsubscribe();
    this.handlesSub = combineLatest([currentPagination$, currentSort$]).pipe(
      map(([currentPagination, currentSort]) => {
        // Reset to page 1 until the route catches up with the search.
        if (currentPagination.currentPage === 1) {
          resetPage = false;
        }
        return {
          currentPage: resetPage ? 1 : currentPagination.currentPage,
          elementsPerPage: currentPagination.pageSize,
          sort: { field: currentSort.field, direction: currentSort.direction },
        };
      }),
      // The route that catches up with the search asks for the same page again.
      distinctUntilChanged(isEqual),
      switchMap((options) => this.handleDataService.findAll(options, false).pipe(getFirstCompletedRemoteData())),
    ).subscribe((res: RemoteData<PaginatedList<Handle>>) => {
      this.handlesRD$.next(res);
      this.isLoading = false;
      if (res.hasFailed) {
        this.notificationsService.error(null, res.errorMessage);
      }
    });
  }

  getItemPageRoute(id: string): string {
    return getEntityPageRoute(null, id);
  }

  type2route(type: string): (id: string) => string {
    switch (type) {
      case COMMUNITY:
        return getCommunityPageRoute;
      case COLLECTION:
        return getCollectionPageRoute;
      case ITEM:
        return this.getItemPageRoute;
    }
  }

  getHandleTargetPageRoute(handle: Handle): string {
    return this.type2route(handle.resourceTypeID)(handle.resourceId);
  }

  shouldLink(handle: Handle): boolean {
    return handle.resourceTypeID !== SITE;
  }

  /**
   * Updates the page
   */
  onPageChange() {
    this.getAllHandles();
  }

  /**
   * Mark the handle as selected or unselect if it is already clicked.
   * @param handleId id of the selected handle
   */
  switchSelectedHandle(handleId) {
    if (this.selectedHandle === handleId) {
      this.selectedHandle = null;
    } else {
      this.selectedHandle = handleId;
    }
  }

  /**
   * Redirect to the new handle component with the current pagination options.
   */
  redirectWithCurrentPage() {
    this.router.navigate([this.handleRoute, this.newHandlePath],
      { queryParams: { currentPage: this.options.currentPage } },
    );
  }

  /**
   * Redirect to the edit handle component with the handle attributes passed in the url.
   */
  redirectWithHandleParams() {
    // check if is selected some handle
    if (isEmpty(this.selectedHandle)) {
      return;
    }

    this.handlesRD$.pipe(
      // take just one value from subscription because if is the subscription active this code runs after every
      // this.handleRD$ update
      take(1),
    ).subscribe((handleRD) => {
      handleRD?.payload?.page.forEach(handle => {
        if (handle.id === this.selectedHandle) {
          this.switchSelectedHandle(this.selectedHandle);
          this.router.navigate([this.handleRoute, this.editHandlePath],
            { queryParams: { id: handle.id, _selflink: handle._links.self.href, handle: handle.handle,
              url: handle.url, resourceType: handle.resourceTypeID, resourceId: handle.resourceId,
              currentPage: this.options.currentPage } },
          );
        }
      });
    });
  }

  /**
   * Delete the selected handle. The server answers after the handle is deleted, so the table is loaded then.
   */
  deleteHandles() {
    const deletedHandle = this.handlesRD$.value?.payload?.page.find((handle) => handle.id === this.selectedHandle);
    if (isEmpty(deletedHandle) || this.isDeleting) {
      return;
    }

    const isLastRow = this.handlesRD$.value.payload.page.length === 1;
    this.isDeleting = true;
    this.isLoading = true;
    const requestId = this.requestService.generateRequestId();
    this.requestService.send(new DeleteRequest(requestId, deletedHandle._links.self.href));

    this.deleteSub = this.requestService.getByUUID(requestId).pipe(
      // wait for the response, the request emits also before it and after it
      filter(info => isNotEmpty(info?.response?.statusCode)),
      take(1),
    ).subscribe(info => {
      const load = this.loadAfterDelete;
      this.isDeleting = false;
      this.loadAfterDelete = null;
      if (info.response.statusCode.toString().startsWith(SUCCESSFUL_RESPONSE_START_CHAR)) {
        this.notificationsService.success(null, this.translateService.get('handle-table.delete-handle.notify.successful'));
        if (this.selectedHandle === deletedHandle.id) {
          this.selectedHandle = null;
        }
        if (isLastRow && !load) {
          this.openPreviousPage();
        }
        this.getAllHandles(load?.resetPage);
      } else {
        this.isLoading = false;
        if (load) {
          this.getAllHandles(load.resetPage);
        }
        // compose error message with message definition and server error
        const errorMessage = this.translateService.instant('handle-table.delete-handle.notify.error') + ': ' + info.response.errorMessage;
        this.notificationsService.error(null, errorMessage);
      }
    });
  }

  /**
   * Leave a page that has no rows any more. The table follows the route.
   */
  private openPreviousPage() {
    this.getCurrentPagination().pipe(take(1)).subscribe(({ currentPage }) => {
      if (currentPage > 1) {
        this.paginationService.updateRoute(this.options.id, { page: currentPage - 1 }, {}, false, { replaceUrl: true });
      }
    });
  }

  /**
   * The search option is selected from the dropdown menu.
   * @param event with the selected value
   */
  setSearchOption(event) {
    this.searchOption = event?.target?.innerHTML;
    // Reset search query when changing search option
    this.searchQuery = '';
  }

  /**
   * Get translated resource type name for table display
   * Converts constants like 'Community', 'Collection', 'Item', 'Site' to translated strings
   */
  getTranslatedResourceType(resourceTypeID: string): string {
    if (!resourceTypeID) {
      return '';
    }

    // Map the constant values to lowercase for translation keys
    const resourceTypeKey = resourceTypeID.toLowerCase();
    const translationKey = `handle-table.search.resource-type.${resourceTypeKey}`;

    // Return translated value, fallback to original if translation not found
    const translated = this.translateService.instant(translationKey);
    return translated !== translationKey ? translated : resourceTypeID;
  }

  /**
   * Parse internal search query to server format
   */
  private parseInternalSearchQuery(searchQuery: string): string {
    const normalizedQuery = searchQuery.toLowerCase();
    if (normalizedQuery === 'yes') {
      return 'internal';
    } else if (normalizedQuery === 'no') {
      return 'external';
    }
    return searchQuery;
  }

  /**
   * Parse resource type search query to server format (converts to numeric ID)
   */
  private parseResourceTypeSearchQuery(searchQuery: string): string {
    const id = HandleResourceTypeIdSerializer.Serialize(searchQuery);
    return id ? id.toString() : INVALID_RESOURCE_TYPE_ID.toString();
  }

  /**
   * Update the sortConfiguration based on the `searchOption` and the `searchQuery` but parse that attributes at first.
   * @param searchQuery
   */
  searchHandles() {
    if (isEmpty(this.searchOption)) {
      return;
    }

    // parse searchQuery for the server request
    // the new sorting query is in the format e.g. `handle:123456`, `resourceTypeId:2`, `url:internal`
    let parsedSearchOption = '';
    let parsedSearchQuery = '';
    if (this.searchQuery) {
      parsedSearchQuery = this.searchQuery;
      switch (this.searchOption) {
        case this.handleOption:
          parsedSearchOption = HANDLE_SEARCH_OPTION;
          break;
        case this.internalOption:
          parsedSearchOption = URL_SEARCH_OPTION;
          parsedSearchQuery = this.parseInternalSearchQuery(this.searchQuery);
          break;
        case this.resourceTypeOption:
          parsedSearchOption = RESOURCE_TYPE_SEARCH_OPTION;
          parsedSearchQuery = this.parseResourceTypeSearchQuery(this.searchQuery);
          break;
      }
    }

    this.sortConfiguration.field = parsedSearchOption + ':' + parsedSearchQuery;
    // The results start on page 1. Replace the URL instead of adding a history entry,
    // because Back cannot restore the search filter, which is not in the URL.
    this.paginationService.updateRoute(this.options.id, { page: 1 }, {}, false, { replaceUrl: true });
    this.getAllHandles(true);
  }

  private initializePaginationOptions() {
    this.options = defaultPagination;
  }

  private initializeSortingOptions() {
    this.sortConfiguration = defaultSortConfiguration;
  }

  /**
   * Get the current pagination options.
   */
  private getCurrentPagination() {
    return this.paginationService.getCurrentPagination(this.options.id, defaultPagination);
  }

  /**
   * Get the current sorting options.
   */
  private getCurrentSort() {
    return this.paginationService.getCurrentSort(this.options.id, defaultSortConfiguration);
  }
}
