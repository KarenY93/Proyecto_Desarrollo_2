import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { APP_CONFIG, DEFAULT_APP_CONFIG } from '../../core/app-config';
import { AuthService, MOCK_AUTH } from '../../core/auth/auth.service';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: DEFAULT_APP_CONFIG },
        { provide: MOCK_AUTH, useValue: true },
      ],
    });
  });

  it('inicia sesión y navega al inicio', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    const router = TestBed.inject(Router);
    const nav = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture.componentInstance.username = 'admin.A';
    fixture.componentInstance.password = 'x';
    fixture.componentInstance.submit();
    expect(TestBed.inject(AuthService).role()).toBe('ADMINISTRADOR');
    expect(nav).toHaveBeenCalledWith('/');
  });

  it('muestra el error si el usuario no es válido', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.componentInstance.username = 'ana';
    fixture.componentInstance.password = 'x';
    fixture.componentInstance.submit();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role=alert]')?.textContent).toContain('nombre.H');
  });

  it('alterna la visibilidad de la contraseña', () => {
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[name=password]') as HTMLInputElement;
    expect(input.type).toBe('password');
    (el.querySelector('.eye') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
  });
});
