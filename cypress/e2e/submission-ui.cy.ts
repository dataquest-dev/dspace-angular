// CLARIN parts of the submission form: type, CMDI, distribution license and resource license

const form = '#traditionalpageone form div[role = "group"]';
const licenseInput = 'ds-submission-section-clarin-license input[id = "aspect_submission_StepTransformer_field_license"]';
const statusIcons = {
  Warnings: 'i[role = "img"].fa-exclamation-circle.text-warning',
  Errors: 'i[role = "img"].fa-exclamation-circle.text-danger',
  Valid: 'i[role = "img"].fa-check-circle.text-success',
};
const licenseSection = 'div[id = "section_clarin-license"]';

function chooseType(type: string) {
  cy.get(form + ' input[name = "dc.type"]').click();
  cy.get(form + ' div[role = "listbox"] button[title = "' + type + '"]').click();
}

function hasCmdiCheckbox() {
  return cy.get(form + ' div[id = "local_hasCMDI"] input[type = "checkbox"]');
}

function checkDistributionLicenseStatus(status: string) {
  cy.get('div[id = "license-header"] button i[title = "' + status + '"]').should('be.visible');
}

function checkResourceLicenseStatus(status: string) {
  cy.get(licenseSection).find(statusIcons[status]).should('be.visible');
}

describe('CLARIN submission form', () => {
  beforeEach(() => {
    cy.visit('/submit?collection=' + Cypress.env('DSPACE_TEST_SUBMIT_COLLECTION_UUID') + '&entityType=none');
    cy.loginViaForm(Cypress.env('DSPACE_TEST_ADMIN_USER'), Cypress.env('DSPACE_TEST_ADMIN_PASSWORD'));
    cy.url().should('include', '/workspaceitems');
  });

  it('should show the chosen type', () => {
    chooseType('Corpus');
    cy.get(form + ' input[name = "dc.type"]').should('have.value', 'Corpus');
  });

  it('should show the Has CMDI file field to an administrator', () => {
    cy.get(form + ' label[for = "local_hasCMDI"]').should('be.visible');
  });

  it('should save the Has CMDI file value', () => {
    // choosing the type saves the form and draws it again
    cy.intercept('PATCH', '/server/api/submission/workspaceitems/*').as('save');
    chooseType('Corpus');
    cy.wait('@save');
    hasCmdiCheckbox().check({ force: true });
    hasCmdiCheckbox().should('be.checked');
    cy.get('.submission-form-footer button[id = "save"]').click();
    cy.reload();
    hasCmdiCheckbox().should('be.checked');
  });

  it('should change the step status after accepting and declining the distribution license', () => {
    cy.get('ds-clarin-license-distribution ng-toggle').should('be.visible');
    checkDistributionLicenseStatus('Warnings');
    cy.get('ds-clarin-license-distribution ng-toggle').click();
    checkDistributionLicenseStatus('Valid');
    cy.get('ds-clarin-license-distribution ng-toggle').click();
    checkDistributionLicenseStatus('Warnings');
  });

  it('should pick up the license from the license selector', () => {
    cy.get(licenseInput).should('have.value', 'Select a License ...');
    cy.get('ds-submission-section-clarin-license div[id = "aspect_submission_StepTransformer_item_"] button').click();
    cy.get('section[class = "license-selector is-active"]').should('be.visible');
    cy.get('section[class = "license-selector is-active"] ul li').eq(0).dblclick();
    cy.get(licenseInput).should('have.value', 'Public Domain Mark (PD)');
  });

  it('should require a license when a file is uploaded', () => {
    cy.intercept('POST', '/server/api/submission/workspaceitems/*').as('upload');
    cy.get('ds-uploader').trigger('dragover');
    cy.get('div.ds-document-drop-zone').selectFile('src/assets/images/dspace-logo.svg', { action: 'drag-drop' });
    cy.wait('@upload');
    cy.get(licenseInput).should('have.value', 'Select a License ...');
    checkResourceLicenseStatus('Errors');

    cy.get(licenseInput).click();
    cy.get('ds-submission-section-clarin-license button[id = "license_option_2"]').click();
    cy.get(licenseInput).should('have.value', 'GNU General Public License, version 2');
    checkResourceLicenseStatus('Valid');
  });

  it('should not ask for a license when no file is uploaded', () => {
    cy.get(licenseInput).should('have.value', 'Select a License ...');
    checkResourceLicenseStatus('Valid');
    cy.get(licenseSection).find(statusIcons.Warnings).should('not.exist');
    cy.get(licenseSection).find(statusIcons.Errors).should('not.exist');
  });

  it('should not have the notice step', () => {
    cy.get('ds-submission-section-clarin-license').should('be.visible');
    cy.get('ds-clarin-notice').should('not.exist');
  });
});
