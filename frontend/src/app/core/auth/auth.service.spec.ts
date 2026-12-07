import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../app-config';
import { decodeJwtPayload, normalizeRole } from './auth.models';
import { AuthService, MOCK_AUTH } from './auth.service';

const API = 'http://api.test';

function jwt(payload: object): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b64({ alg: 'HS256' })}.${b64(payload)}.firma`;
}

function setup(mock: boolean) {
  localStorage.clear();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiUrl: API, version: '0', commit: 'x' } },
      { provide: MOCK_AUTH, useValue: mock },
    ],
  });
  return {
    auth: TestBed.inject(AuthService),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('AuthService (modo demo)', () => {
  it('asigna el rol según el sufijo del usuario', () => {
    const { auth } = setup(true);
    const roles: Record<string, string> = {
      'ana.H': 'HUESPED',
      'rosa.r': 'RECEPCIONISTA',
      'admin.A': 'ADMINISTRADOR',
    };
    for (const [user, role] of Object.entries(roles)) {
      auth.login(user, 'x').subscribe();
      expect(auth.role()).toBe(role as never);
    }
  });

  it('rechaza usuarios sin sufijo válido o sin contraseña', () => {
    const { auth } = setup(true);
    let msg = '';
    auth.login('ana', 'x').subscribe({ error: (e: Error) => (msg = e.message) });
    expect(msg).toContain('nombre.H');
    auth.login('ana.H', '').subscribe({ error: (e: Error) => (msg = e.message) });
    expect(msg).toContain('contraseña');
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('restaura la sesión guardada y la cierra con logout', () => {
    const { auth } = setup(true);
    auth.login('ana.H', 'x').subscribe();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: API, version: '0', commit: 'x' } },
        { provide: MOCK_AUTH, useValue: true },
      ],
    });
    const again = TestBed.inject(AuthService);
    expect(again.session()?.username).toBe('ana.H');
    again.logout();
    expect(again.isLoggedIn()).toBeFalse();
    expect(localStorage.getItem('hotel-bahia.session')).toBeNull();
  });

  it('descarta una sesión demo guardada si el modo demo está apagado', () => {
    setup(true).auth.login('ana.H', 'x').subscribe();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: API, version: '0', commit: 'x' } },
        { provide: MOCK_AUTH, useValue: false },
      ],
    });
    expect(TestBed.inject(AuthService).isLoggedIn()).toBeFalse();
  });
});

describe('AuthService (API real)', () => {
  it('inicia sesión con el JWT y toma el rol del token', () => {
    const { auth, http } = setup(false);
    const token = jwt({ sub: 'rosa.R', role: 'recepcionista' });
    auth.login('rosa.R', 'clave').subscribe();
    const req = http.expectOne(`${API}/api/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'rosa.R', password: 'clave' });
    req.flush({ accessToken: token });
    expect(auth.role()).toBe('RECEPCIONISTA');
    expect(auth.session()?.mock).toBeFalse();
    expect(auth.hasRole('ADMINISTRADOR')).toBeFalse();
    expect(auth.hasRole('RECEPCIONISTA', 'ADMINISTRADOR')).toBeTrue();
  });

  it('prefiere el rol de la respuesta y acepta access_token', () => {
    const { auth, http } = setup(false);
    auth.login('a.A', 'x').subscribe();
    http.expectOne(`${API}/api/auth/login`).flush({
      access_token: jwt({ role: 'HUESPED' }),
      user: { username: 'Admin', role: 'ADMIN' },
    });
    expect(auth.role()).toBe('ADMINISTRADOR');
    expect(auth.session()?.username).toBe('Admin');
  });

  it('falla si no hay token o el rol no es válido', () => {
    const { auth, http } = setup(false);
    const errors: string[] = [];
    auth.login('a.A', 'x').subscribe({ error: (e: Error) => errors.push(e.message) });
    http.expectOne(`${API}/api/auth/login`).flush({});
    auth.login('a.A', 'x').subscribe({ error: (e: Error) => errors.push(e.message) });
    http.expectOne(`${API}/api/auth/login`).flush({ accessToken: jwt({ role: 'otro' }) });
    expect(errors[0]).toContain('token');
    expect(errors[1]).toContain('rol');
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('descarta una sesión guardada con el token vencido', () => {
    localStorage.setItem(
      'hotel-bahia.session',
      JSON.stringify({
        token: jwt({ exp: 1 }),
        username: 'x',
        role: 'HUESPED',
        mock: false,
      }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: API, version: '0', commit: 'x' } },
        { provide: MOCK_AUTH, useValue: false },
      ],
    });
    expect(TestBed.inject(AuthService).isLoggedIn()).toBeFalse();
  });
});

describe('auth.models', () => {
  it('normalizeRole acepta variantes y rechaza lo desconocido', () => {
    expect(normalizeRole('Huésped')).toBe('HUESPED');
    expect(normalizeRole('receptionist')).toBe('RECEPCIONISTA');
    expect(normalizeRole(' admin ')).toBe('ADMINISTRADOR');
    expect(normalizeRole('root')).toBeNull();
    expect(normalizeRole(5)).toBeNull();
  });

  it('decodeJwtPayload lee el payload y tolera basura', () => {
    expect(decodeJwtPayload(jwt({ sub: 'u', role: 'ADMIN' }))?.sub).toBe('u');
    expect(decodeJwtPayload('no-es-jwt')).toBeNull();
    expect(decodeJwtPayload('a.%%%.c')).toBeNull();
  });
});
