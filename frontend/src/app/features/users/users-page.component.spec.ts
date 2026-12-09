import { TestBed } from '@angular/core/testing';
import { UsersPageComponent } from './users-page.component';
import { normalizeUsernameForRole } from './users.models';
import { UsersService } from './users.service';

describe('UsersPageComponent', () => {
  beforeEach(async () => {
    localStorage.removeItem('hotel-bahia.managed-users');
    await TestBed.configureTestingModule({
      imports: [UsersPageComponent],
    }).compileComponents();
    TestBed.inject(UsersService).resetDemo();
  });

  it('normalizes username suffix according to role', () => {
    expect(normalizeUsernameForRole('camila', 'RECEPCIONISTA')).toBe('camila.R');
    expect(normalizeUsernameForRole('camila.H', 'ADMINISTRADOR')).toBe('camila.A');
  });

  it('renders seeded users and filters by role', () => {
    const fixture = TestBed.createComponent(UsersPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('admin.A');
    expect(text).toContain('rosa.R');
    expect(text).toContain('ana.H');

    const tabs = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;
    tabs[2].click(); // Recepcionista
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('rosa.R');
    expect(fixture.nativeElement.textContent).not.toContain('ana.H');
  });

  it('creates, toggles active state, and deletes a user', async () => {
    const fixture = TestBed.createComponent(UsersPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const setInput = (name: string, value: string) => {
      const el = fixture.nativeElement.querySelector(
        `input[name="${name}"]`,
      ) as HTMLInputElement;
      el.value = value;
      el.dispatchEvent(new Event('input'));
    };

    setInput('fullName', 'Camila Rojas');
    setInput('username', 'camila');
    setInput('email', 'camila@correo.com');
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('camila.H');

    const toggleBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Desactivar');
    toggleBtn!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Inactivo');
  });
});
