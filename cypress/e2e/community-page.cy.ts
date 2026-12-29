import { testA11y } from 'cypress/support/utils';

describe('Community Page', () => {

  it('should pass accessibility tests', () => {
    cy.visit('/communities/'.concat(Cypress.env('DSPACE_TEST_COMMUNITY')));

    // <ds-community-page> tag must be loaded
    cy.get('ds-community-page').should('be.visible');

    // Analyze <ds-community-page> for accessibility issues
    testA11y('ds-community-page');
  });

  it('should have no raw translation keys in the HTML from the server', () => {
    cy.request('/communities/'.concat(Cypress.env('DSPACE_TEST_COMMUNITY'))).its('body').then((html) => {
      expect(html.includes('</ds-search-facet-option>'), 'the page has values of the filters').to.equal(true);
      expect(html.match(/>\s*search\.filters\.[^<]*/g), 'raw translation keys').to.equal(null);
    });
  });
});
