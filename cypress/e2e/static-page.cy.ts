describe('Static page', () => {
  ['en', 'cs'].forEach((language) => {
    it(`should open the search from the examples in the FAQ (${language})`, () => {
      cy.setCookie('dsLanguage', language);
      cy.visit('/static/faq.html');

      cy.get('ds-static-page a[href$="?query=PDT+wordnet"]').click();

      cy.location('pathname').should('eq', '/search');
      cy.get('ds-search-page').should('exist');
    });
  });
});
