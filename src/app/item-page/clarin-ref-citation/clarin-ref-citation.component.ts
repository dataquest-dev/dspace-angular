import { Clipboard } from '@angular/cdk/clipboard';
import { AsyncPipe } from '@angular/common';
import {
  Component,
  Input,
  OnInit,
  ViewChild,
} from '@angular/core';
import {
  NgbModal,
  NgbTooltip,
  NgbTooltipModule,
} from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import { BehaviorSubject } from 'rxjs';

import { RemoteDataBuildService } from '../../core/cache/builders/remote-data-build.service';
import { ConfigurationDataService } from '../../core/data/configuration-data.service';
import { GetRequest } from '../../core/data/request.models';
import { RequestService } from '../../core/data/request.service';
import { HALEndpointService } from '../../core/shared/hal-endpoint.service';
import { Item } from '../../core/shared/item.model';
import { getFirstCompletedRemoteData } from '../../core/shared/operators';
import { BtnDisabledDirective } from '../../shared/btn-disabled.directive';
import { ClarinRefCitationModalComponent } from '../clarin-ref-citation-modal/clarin-ref-citation-modal.component';


/**
 * The citation part in the ref-box component.
 * The components shows formatted text, the copy button and the modal buttons for the copying citation
 * in the `bibtex` and `cmdi` format.
 */
@Component({
  imports: [
    AsyncPipe,
    BtnDisabledDirective,
    ClarinRefCitationModalComponent,
    NgbTooltipModule,
    TranslateModule,
  ],
  selector: 'ds-clarin-ref-citation',
  templateUrl: './clarin-ref-citation.component.html',
  styleUrls: ['./clarin-ref-citation.component.scss'],
})
export class ClarinRefCitationComponent implements OnInit {

  /**
   * The current item.
   */
  @Input() item: Item;

  /**
   * After clicking on the `Copy` icon the message `Copied` is popped up.
   */
  @ViewChild('tooltip', { static: false }) tooltipRef: NgbTooltip;

  /**
   * Name of the Item
   */
  itemNameText: string;

  /**
   * The content of the reference box, which will be displayed in the tooltip.
   * This content is fetched from the RefBox Controller and sanitized by Angular when rendered.
   * It is empty when the server does not return the citation.
   */
  refboxContent: BehaviorSubject<string> = new BehaviorSubject<string>(null);

  /**
   * The raw content of the reference box, which is fetched from the RefBox Controller.
   */
  refboxCopyContent = '';

  constructor(private configurationService: ConfigurationDataService,
              private clipboard: Clipboard,
              private modalService: NgbModal,
              private requestService: RequestService,
              protected rdbService: RemoteDataBuildService,
              protected halService: HALEndpointService) {
  }

  ngOnInit(): void {
    void this.fetchRefBoxContent()
      .then((content) => {
        this.refboxCopyContent = content; // Store raw HTML
        this.refboxContent.next(content);
      }).catch((error) => {
        console.error('Failed to fetch refbox content:', error);
        this.refboxContent.next('');
      });
    this.itemNameText = this.item?.firstMetadataValue('dc.title');
  }

  /**
   * Copy the text from the reference box to the clipboard.
   * Remove the html tags from the text and copy only the plain text.
   */
  copyText() {
    // The disabled button does not stop every click
    if (!this.refboxCopyContent) {
      return;
    }
    const doc = new DOMParser().parseFromString(this.refboxCopyContent, 'text/html');
    this.clipboard.copy(doc.body.textContent || '');
    setTimeout(() => {
      this.tooltipRef.close();
    }, 700);
  }

  /**
   * Fetch the content of the reference box from the RefBox Controller.
   */
  async fetchRefBoxContent(): Promise<string> {
    const requestId = this.requestService.generateRequestId();
    const getRequest = new GetRequest(
      requestId,
      this.halService.getRootHref() + '/core/refbox?handle=' + this.item?.handle,
    );
    this.requestService.send(getRequest);

    try {
      const res: any = await this.rdbService.buildFromRequestUUID(requestId)
        .pipe(getFirstCompletedRemoteData()).toPromise();
      return res?.payload?.displayText || '';
    } catch (error) {
      return '';
    }
  }

  /**
   * Open the citation modal with the data retrieved from the OAI-PMH.
   * @param citationType
   */
  async openModal(citationType: string) {
    const modal = this.modalService.open(ClarinRefCitationModalComponent, {
      size: 'xl',
      ariaLabelledBy: 'modal-basic-title',
    });

    // Set initial properties
    modal.componentInstance.itemName = this.itemNameText;
    modal.componentInstance.citationType = citationType;

    // Fetch the citation text from the API
    let citationText = '';
    await this.getCitationText(citationType)
      .then(res => {
        citationText = res.payload?.metadata || ''; // Fallback to empty string if metadata is undefined
        modal.componentInstance.citationText = citationText; // Set citationText after fetching
        modal.componentInstance.citationFailed = !citationText;
      });

    // Ensure the modal content is selected after rendering
    modal.componentInstance.selectContentOnLoad();
  }

  /**
   * Get the OAI-PMH data through the RefBox Controller
   */
  getCitationText(citationType): Promise<any> {
    const requestId = this.requestService.generateRequestId();
    // Create the request
    const getRequest = new GetRequest(requestId, this.halService.getRootHref() + '/core/refbox/citations?type=' +
    citationType + '&handle=' + this.item?.handle);

    // Call get request
    this.requestService.send(getRequest);

    // Process and return the response
    return this.rdbService.buildFromRequestUUID(requestId)
      .pipe(getFirstCompletedRemoteData()).toPromise();
  }
}
