import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UsersApiService } from './users-api.service';
import { UsersPageComponent } from './users-page.component';
import type { ManagedUser, RoleInvite } from './users.models';

const SAMPLE_USERS: ManagedUser[] = [
  {
    id: 'usr-admin',
    fullName: 'Administrador General',
    username: 'admin',
    email: 'admin@hotelbahia.co',
    role: 'ADMINISTRADOR',
    createdAt: '2026-11-01',
  },
  {
    id: 'usr-rosa',
    fullName: 'Rosa Martínez',
    username: 'rosa',
    email: 'rosa.recepcion@hotelbahia.co',
    role: 'RECEPCIONISTA',
    createdAt: '2026-11-05',
  },
  {
    id: 'usr-ana',
    fullName: 'Ana Pérez',
    username: 'ana',
    email: 'ana.perez@correo.com',
    role: 'HUESPED',
    createdAt: '2026-11-12',
  },
];

describe('UsersPageComponent', () => {
  let api: jasmine.SpyObj<UsersApiService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<UsersApiService>('UsersApiService', [
      'listUsers',
      'updateUserRole',
      'listInvites',
      'createInvite',
    ]);
    api.listUsers.and.returnValue(of(SAMPLE_USERS));
    api.listInvites.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [UsersPageComponent],
      providers: [{ provide: UsersApiService, useValue: api }],
    }).compileComponents();
  });

  it('renders users from backend and filters by role', () => {
    const fixture = TestBed.createComponent(UsersPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('admin');
    expect(text).toContain('rosa');
    expect(text).toContain('ana');

    const tabs = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;
    tabs[2].click(); // Recepcionista
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('rosa');
    expect(fixture.nativeElement.textContent).not.toContain('ana.perez@correo.com');
  });

  it('generates a one-time staff invite code', () => {
    const invite: RoleInvite = {
      code: 'INV-REC-ABC123',
      role: 'RECEPCIONISTA',
      createdBy: 'admin',
      createdAt: '2026-12-11T16:00:00.000Z',
      expiresAt: '2026-12-12T16:00:00.000Z',
    };
    api.createInvite.and.returnValue(of(invite));

    const fixture = TestBed.createComponent(UsersPageComponent);
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.createInvite).toHaveBeenCalledWith('RECEPCIONISTA');
    expect(fixture.nativeElement.textContent).toContain('INV-REC-ABC123');
  });
});
