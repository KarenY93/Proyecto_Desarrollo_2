import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { APP_CONFIG } from '../app-config';
import { Session } from './auth.models';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

function setup(session: Session | null) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      { provide: AuthService, useValue: { session: signal(session) } },
    ],
  });
  return { http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController) };
}

describe('authInterceptor', () => {
  it('agrega Bearer a las llamadas a la API', () => {
    const { http, ctrl } = setup({ token: 'T', username: 'u', role: 'HUESPED', mock: false });
    http.get('http://api.test/api/x').subscribe();
    expect(ctrl.expectOne('http://api.test/api/x').request.headers.get('Authorization')).toBe('Bearer T');
  });

  it('no lo agrega a otros orígenes, sin sesión ni con sesión demo', () => {
    let { http, ctrl } = setup({ token: 'T', username: 'u', role: 'HUESPED', mock: false });
    http.get('http://otro.test/x').subscribe();
    expect(ctrl.expectOne('http://otro.test/x').request.headers.has('Authorization')).toBeFalse();

    TestBed.resetTestingModule();
    ({ http, ctrl } = setup(null));
    http.get('http://api.test/y').subscribe();
    expect(ctrl.expectOne('http://api.test/y').request.headers.has('Authorization')).toBeFalse();

    TestBed.resetTestingModule();
    ({ http, ctrl } = setup({ token: 'mock-session', username: 'u', role: 'HUESPED', mock: true }));
    http.get('http://api.test/z').subscribe();
    expect(ctrl.expectOne('http://api.test/z').request.headers.has('Authorization')).toBeFalse();
  });
});
