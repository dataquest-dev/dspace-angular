import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';

import { DsDynamicAutocompleteService } from './ds-dynamic-autocomplete.service';

describe('DsDynamicAutocompleteService', () => {
  const translateService = {
    get: () => of('Label'),
    instant: () => 'Label',
  } as unknown as TranslateService;

  describe('prettifySponsorSuggestion', () => {
    it('should escape markup in the funding code and name', () => {
      expect(DsDynamicAutocompleteService.prettifySponsorSuggestion('<b>1</b>', 'A & <img src="x">', translateService))
        .toEqual('<b>Label: </b>&lt;b&gt;1&lt;/b&gt;<br><b>Label: </b>A &amp; &lt;img src=&quot;x&quot;&gt;');
    });

    it('should show only the part that is filled in', () => {
      expect(DsDynamicAutocompleteService.prettifySponsorSuggestion('', 'Name', translateService)).toEqual('<b>Label: </b>Name');
      expect(DsDynamicAutocompleteService.prettifySponsorSuggestion('Code', undefined, translateService)).toEqual('<b>Label: </b>Code');
    });
  });

  describe('pretifyLanguageSuggestion', () => {
    it('should escape markup in the language code and name', () => {
      expect(DsDynamicAutocompleteService.pretifyLanguageSuggestion({ value: '<b>en</b>', display: 'A & <img src="x">' }, translateService))
        .toEqual('<b>Label: </b>&lt;b&gt;en&lt;/b&gt;<br><b>Label: </b>A &amp; &lt;img src=&quot;x&quot;&gt;');
    });
  });
});
