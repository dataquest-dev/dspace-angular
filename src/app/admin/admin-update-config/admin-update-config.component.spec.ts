import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import {
  NEVER,
  of,
  throwError,
} from 'rxjs';

import { NotificationsService } from '../../shared/notifications/notifications.service';
import { NotificationsServiceStub } from '../../shared/testing/notifications-service.stub';
import { AdminUpdateConfigComponent } from './admin-update-config.component';
import {
  AdminUpdateConfigService,
  ConfigFile,
} from './admin-update-config.service';

describe('AdminUpdateConfigComponent', () => {
  let component: AdminUpdateConfigComponent;
  let fixture: ComponentFixture<AdminUpdateConfigComponent>;
  let configService: jasmine.SpyObj<AdminUpdateConfigService>;

  const [fileA, fileB] = ['a.xml', 'b.xml'].map((fileName) => ({ fileName, size: 1, lastModified: '2026-01-01T00:00:00Z' } as unknown as ConfigFile));

  beforeEach(() => {
    configService = jasmine.createSpyObj('configService', ['getConfigFiles', 'getConfigFileContent', 'saveConfigFile']);
    configService.getConfigFiles.and.returnValue(of([fileA, fileB]));
    configService.getConfigFileContent.and.returnValue(of('text of A'));
    configService.saveConfigFile.and.returnValue(of({} as any));
    TestBed.configureTestingModule({
      imports: [AdminUpdateConfigComponent, TranslateModule.forRoot()],
      providers: [
        { provide: AdminUpdateConfigService, useValue: configService },
        { provide: NotificationsService, useClass: NotificationsServiceStub },
      ],
    });
    fixture = TestBed.createComponent(AdminUpdateConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    component.onFileSelect(fileA);
    component.fileContent = 'edited text of A';
  });

  it('should save the edited text into the selected file', () => {
    component.saveFile();

    expect(configService.saveConfigFile).toHaveBeenCalledOnceWith('a.xml', 'edited text of A');
  });

  it('should not save the text of the previous file when the selected file can not be loaded', () => {
    configService.getConfigFileContent.and.returnValue(throwError(() => new Error('Server error')));

    component.onFileSelect(fileB);
    component.saveFile();

    expect(configService.saveConfigFile).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#xmlContent')).toBeNull();
  });

  it('should not let the user select another file while the file is being saved', async () => {
    configService.saveConfigFile.and.returnValue(NEVER);
    const select = fixture.nativeElement.querySelector('#fileSelect');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(select.disabled).withContext('before the save').toBeFalse();

    component.saveFile();
    await fixture.whenStable();
    expect(select.disabled).withContext('during the save').toBeTrue();
  });
});
