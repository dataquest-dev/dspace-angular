import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  ComponentFixture,
  TestBed,
  waitForAsync,
} from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import {
  TranslateLoader,
  TranslateModule,
} from '@ngx-translate/core';
import { of } from 'rxjs';

import { ScriptDataService } from '../../core/data/processes/script-data.service';
import { RequestService } from '../../core/data/request.service';
import { RouterMock } from '../../shared/mocks/router.mock';
import { TranslateLoaderMock } from '../../shared/mocks/translate-loader.mock';
import { NotificationsService } from '../../shared/notifications/notifications.service';
import { ActivatedRouteStub } from '../../shared/testing/active-router.stub';
import { NotificationsServiceStub } from '../../shared/testing/notifications-service.stub';
import { ProcessParameter } from '../processes/process-parameter.model';
import { Script } from '../scripts/script.model';
import { ScriptParameter } from '../scripts/script-parameter.model';
import { ProcessFormComponent } from './process-form.component';
import { ScriptsSelectComponent } from './scripts-select/scripts-select.component';

describe('ProcessFormComponent', () => {
  let component: ProcessFormComponent;
  let fixture: ComponentFixture<ProcessFormComponent>;
  let scriptService;
  let router;
  let parameterValues;
  let script;

  function init() {
    const param1 = new ScriptParameter();
    const param2 = new ScriptParameter();
    script = Object.assign(new Script(), { parameters: [param1, param2] });
    parameterValues = [
      Object.assign(new ProcessParameter(), { name: '-a', value: 'bla' }),
      Object.assign(new ProcessParameter(), { name: '-b', value: '123' }),
      Object.assign(new ProcessParameter(), { name: '-c', value: 'value' }),
    ];
    scriptService = jasmine.createSpyObj(
      'scriptService',
      {
        invoke: of({
          response:
            {
              isSuccessful: true,
            },
        }),
      },
    );
    router = {
      navigateByUrl: () => undefined,
    };
  }

  beforeEach(waitForAsync(() => {
    init();
    TestBed.configureTestingModule({
      imports: [
        FormsModule,
        TranslateModule.forRoot({
          loader: {
            provide: TranslateLoader,
            useClass: TranslateLoaderMock,
          },
        }),
        ProcessFormComponent,
      ],
      providers: [
        { provide: ScriptDataService, useValue: scriptService },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
        { provide: RequestService, useValue: jasmine.createSpyObj('requestService', ['removeBySubstring', 'removeByHrefSubstring']) },
        { provide: Router, useValue: new RouterMock() },
        { provide: ActivatedRoute, useValue: new ActivatedRouteStub() },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ProcessFormComponent, {
        remove: {
          imports: [
            ScriptsSelectComponent,
          ],
        },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ProcessFormComponent);
    component = fixture.componentInstance;
    component.parameters = parameterValues;
    component.selectedScript = script;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call invoke on the scriptService on submit', () => {
    component.submitForm({ controls: {} } as any);
    expect(scriptService.invoke).toHaveBeenCalled();
  });

  describe('when undefined parameters are provided', () => {
    beforeEach(() => {
      component.parameters = undefined;
    });

    it('should invoke the script with an empty array of parameters', () => {
      component.submitForm({ controls: {} } as any);
      expect(scriptService.invoke).toHaveBeenCalledWith(script.id, [], jasmine.anything());
    });
  });

  describe('when a script is selected', () => {
    let otherScript: Script;

    function emitSelect(): void {
      fixture.debugElement.query(By.css('ds-scripts-select')).triggerEventHandler('select', otherScript);
    }

    beforeEach(() => {
      otherScript = Object.assign(new Script(), { id: 'other-script', parameters: [new ScriptParameter()] });
    });

    it('should clear the parameters of the script that was selected before', () => {
      emitSelect();

      expect(component.parameters).toBeUndefined();
      expect(component.selectedScript).toBe(otherScript);
    });

    it('should keep the parameters of a repeated process when its script is selected', () => {
      component.selectedScript = undefined;

      emitSelect();
      emitSelect();

      expect(component.parameters).toEqual(parameterValues);
      expect(component.selectedScript).toBe(otherScript);
    });

    it('should clear an empty parameters array so the mandatory parameters get seeded', () => {
      component.parameters = [];

      emitSelect();

      expect(component.parameters).toBeUndefined();
    });

    it('should not send a file of the script that was selected before', () => {
      component.parameters = [Object.assign(new ProcessParameter(), { name: '-f', value: new File([''], 'first.csv') })];
      component.submitForm({ controls: {} } as any);

      emitSelect();
      component.submitForm({ controls: {} } as any);

      expect(scriptService.invoke.calls.mostRecent().args).toEqual([otherScript.id, [], []]);
    });

    it('should clear the message about the missing parameters of the script that was selected before', () => {
      component.selectedScript = Object.assign(new Script(), { id: 'first-script', parameters: [Object.assign(new ScriptParameter(), { name: '-i', mandatory: true })] });
      component.submitForm({ controls: {} } as any);
      expect(component.missingParameters).toEqual(['-i']);

      emitSelect();

      expect(component.missingParameters).toEqual([]);
    });

    it('should clear the parameters of the script that was selected before through updateScript', () => {
      component.updateScript(otherScript);

      expect(component.parameters).toBeUndefined();
      expect(component.selectedScript).toBe(otherScript);
    });
  });
});
