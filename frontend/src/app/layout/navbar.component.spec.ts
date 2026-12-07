import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { APP_CONFIG, DEFAULT_APP_CONFIG } from '../core/app-config';
import { AuthService, MOCK_AUTH } from '../core/auth/auth.service';
import { NavbarComponent } from './navbar.component';

describe('NavbarComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: DEFAULT_APP_CONFIG },
        { provide: MOCK_AUTH, useValue: true },
      ],
    });
  });

  const links = (el: HTMLElement) =>
    Array.from(el.querySelectorAll('nav a')).map((a) => a.textContent?.trim());

  it('muestra la barra pública y el botón de iniciar sesión sin sesión', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(links(el)).toEqual(['Inicio', 'Catálogo', 'Ofertas']);
    expect(el.textContent).toContain('Iniciar sesión');
  });

  it('cambia de barra según el rol y muestra usuario y rol', () => {
    const auth = TestBed.inject(AuthService);
    auth.login('rosa.R', 'x').subscribe();
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(links(el)).toContain('Recepción');
    expect(el.textContent).toContain('rosa.R');
    expect(el.textContent).toContain('Recepcionista');
  });

  it('abre y cierra el menú móvil', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toggle = el.querySelector('.menu-toggle') as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(el.querySelector('nav')?.classList).toContain('open');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    toggle.click();
    fixture.detectChanges();
    expect(el.querySelector('nav')?.classList).not.toContain('open');
  });

  it('cierra sesión con el botón Salir', () => {
    const auth = TestBed.inject(AuthService);
    auth.login('ana.H', 'x').subscribe();
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const salir = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Salir',
    ) as HTMLButtonElement;
    salir.click();
    expect(auth.isLoggedIn()).toBeFalse();
  });
});
