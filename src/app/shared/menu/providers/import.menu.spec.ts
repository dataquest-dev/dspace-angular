/**
 * The contents of this file are subject to the license and copyright
 * detailed in the LICENSE and NOTICE files at the root of the source
 * tree and available online at
 *
 * http://www.dspace.org/license/
 */

import { TestBed } from '@angular/core/testing';
import {
  BehaviorSubject,
  of,
} from 'rxjs';

import { AuthorizationDataService } from '../../../core/data/feature-authorization/authorization-data.service';
import { ScriptDataService } from '../../../core/data/processes/script-data.service';
import { AuthorizationDataServiceStub } from '../../testing/authorization-service.stub';
import { ScriptServiceStub } from '../../testing/script-service.stub';
import { MenuItemType } from '../menu-item-type.model';
import { PartialMenuSection } from '../menu-provider.model';
import { ImportMenuProvider } from './import.menu';

describe('ImportMenuProvider', () => {
  const expectedTopSection: PartialMenuSection = {
    accessibilityHandle: 'import',
    visible: true,
    model: {
      type: MenuItemType.TEXT,
      text: 'menu.section.import',
    },
    icon: 'file-import',
  };

  const expectedSubSections: PartialMenuSection[] = [
    {
      visible: true,
      model: {
        type: MenuItemType.LINK,
        text: 'menu.section.import_metadata',
        link: '/admin/metadata-import',
      },
    },
    {
      visible: true,
      model: {
        type: MenuItemType.LINK,
        text: 'menu.section.import_batch',
        link: '/admin/batch-import',
      },
    },
  ];

  let provider: ImportMenuProvider;
  let authorizationServiceStub = new AuthorizationDataServiceStub();

  beforeEach(() => {
    spyOn(authorizationServiceStub, 'isAuthorized').and.returnValue(
      of(true),
    );

    TestBed.configureTestingModule({
      providers: [
        ImportMenuProvider,
        { provide: AuthorizationDataService, useValue: authorizationServiceStub },
        { provide: ScriptDataService, useClass: ScriptServiceStub },
      ],
    });
    provider = TestBed.inject(ImportMenuProvider);
  });

  it('should be created', () => {
    expect(provider).toBeTruthy();
  });

  it('getTopSection should return expected menu section', (done) => {
    provider.getTopSection().subscribe((section) => {
      expect(section).toEqual(expectedTopSection);
      done();
    });
  });

  it('getSubSections should return expected menu sections', (done) => {
    provider.getSubSections().subscribe((sections) => {
      expect(sections).toEqual(expectedSubSections);
      done();
    });
  });

  it('should not request protected scripts before authorization or after logout', () => {
    const authorized$ = new BehaviorSubject(false);
    (authorizationServiceStub.isAuthorized as jasmine.Spy).and.returnValue(authorized$);
    const scripts = TestBed.inject(ScriptDataService);
    const scriptCheck = spyOn(scripts, 'scriptWithNameExistsAndCanExecute').and.returnValue(of(true));
    let visible: boolean[];
    const subscription = provider.getSubSections().subscribe(sections => {
      visible = sections.map(section => section.visible as boolean);
    });
    expect(scriptCheck).not.toHaveBeenCalled();
    expect(visible).toEqual([false, false]);
    authorized$.next(true);
    expect(scriptCheck).toHaveBeenCalledTimes(1);
    expect(visible).toEqual([true, true]);
    authorized$.next(false);
    expect(scriptCheck).toHaveBeenCalledTimes(1);
    expect(visible).toEqual([false, false]);
    subscription.unsubscribe();
  });
});
