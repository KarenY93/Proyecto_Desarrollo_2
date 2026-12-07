import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from './app-config';
import { VersionService, shortCommit } from './version.service';

describe('VersionService', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '1.0.0', commit: 'abcdef123456' } },
      ],
    });
    return { service: TestBed.inject(VersionService), http: TestBed.inject(HttpTestingController) };
  }

  it('lee /version del backend', () => {
    const { service, http } = setup();
    expect(service.api()).toBeUndefined();
    service.load();
    http.expectOne('http://api.test/version').flush({ name: 'x', version: '1.2.0', commit: 'f00ba12', environment: 'production' });
    expect(service.api()).toEqual({ version: '1.2.0', commit: 'f00ba12' });
  });

  it('marca el backend como no disponible si falla', () => {
    const { service, http } = setup();
    service.load();
    http.expectOne('http://api.test/version').error(new ProgressEvent('error'));
    expect(service.api()).toBeNull();
  });

  it('shortCommit acorta a 7 caracteres', () => {
    expect(shortCommit('abcdef123456')).toBe('abcdef1');
    expect(shortCommit('dev')).toBe('dev');
  });
});
