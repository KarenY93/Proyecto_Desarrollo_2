import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { signal } from '@angular/core';
import { Role } from './auth.models';
import { AuthService } from './auth.service';
import { authGuard, roleGuard } from './auth.guard';

function run(guard: ReturnType<typeof roleGuard> | typeof authGuard, role: Role | null, url = '/reports') {
  TestBed.resetTestingModule();
  const state = signal(role);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AuthService,
        useValue: {
          isLoggedIn: () => state() !== null,
          hasRole: (...roles: Role[]) => state() !== null && roles.includes(state() as Role),
        },
      },
    ],
  });
  return TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
}

describe('guards', () => {
  it('authGuard deja pasar con sesión', () => {
    expect(run(authGuard, 'HUESPED')).toBeTrue();
  });

  it('sin sesión envía a /login con returnUrl', () => {
    const result = run(authGuard, null, '/reports') as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login?returnUrl=%2Freports');
    const viaRole = run(roleGuard('ADMINISTRADOR'), null, '/reports') as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(viaRole)).toBe('/login?returnUrl=%2Freports');
  });

  it('roleGuard permite solo los roles indicados', () => {
    expect(run(roleGuard('ADMINISTRADOR'), 'ADMINISTRADOR')).toBeTrue();
    const denied = run(roleGuard('ADMINISTRADOR'), 'HUESPED') as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(denied)).toBe('/');
  });
});
