import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ROLE_LABELS, Role } from '../../core/auth/auth.models';
import {
  ALL_ROLES,
  ManagedUser,
  ROLE_SUFFIX,
} from './users.models';
import { UsersService } from './users.service';

export type UserRoleFilter = 'TODOS' | Role;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-users-page',
  imports: [FormsModule],
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.css',
})
export class UsersPageComponent {
  private readonly usersService = inject(UsersService);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roleSuffix = ROLE_SUFFIX;
  protected readonly roles = ALL_ROLES;
  protected readonly users = this.usersService.users;

  // Filtros
  protected readonly roleFilter = signal<UserRoleFilter>('TODOS');
  protected readonly searchQuery = signal('');

  // Formulario lateral (crear / editar)
  protected readonly editingId = signal<string | null>(null);
  protected readonly fullName = signal('');
  protected readonly username = signal('');
  protected readonly email = signal('');
  protected readonly role = signal<Role>('HUESPED');
  protected readonly active = signal(true);

  protected readonly confirmDeleteId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected readonly counts = computed(() => {
    const list = this.users();
    return {
      total: list.length,
      activos: list.filter((u) => u.active).length,
      huespedes: list.filter((u) => u.role === 'HUESPED').length,
      recepcionistas: list.filter((u) => u.role === 'RECEPCIONISTA').length,
      administradores: list.filter((u) => u.role === 'ADMINISTRADOR').length,
    };
  });

  protected readonly filteredUsers = computed(() => {
    const rf = this.roleFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.users()
      .filter((u) => rf === 'TODOS' || u.role === rf)
      .filter((u) => {
        if (!q) {
          return true;
        }
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        );
      });
  });

  protected setRoleFilter(next: UserRoleFilter): void {
    this.roleFilter.set(next);
  }

  protected startCreate(): void {
    this.clearFeedback();
    this.editingId.set(null);
    this.fullName.set('');
    this.username.set('');
    this.email.set('');
    this.role.set('HUESPED');
    this.active.set(true);
  }

  protected startEdit(user: ManagedUser): void {
    this.clearFeedback();
    this.confirmDeleteId.set(null);
    this.editingId.set(user.id);
    this.fullName.set(user.fullName);
    this.username.set(user.username);
    this.email.set(user.email);
    this.role.set(user.role);
    this.active.set(user.active);
  }

  protected saveUser(): void {
    const fullName = this.fullName().trim();
    const username = this.username().trim();
    const email = this.email().trim();

    if (!fullName) {
      this.error.set('Ingresa el nombre completo del usuario.');
      return;
    }
    if (!username) {
      this.error.set('Ingresa el nombre de usuario.');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      this.error.set('Ingresa un correo electrónico válido.');
      return;
    }

    this.clearFeedback();
    try {
      const id = this.editingId();
      if (id) {
        const updated = this.usersService.update(id, {
          fullName,
          username,
          email,
          role: this.role(),
          active: this.active(),
        });
        this.notice.set(`Usuario ${updated.username} actualizado.`);
      } else {
        const created = this.usersService.create({
          fullName,
          username,
          email,
          role: this.role(),
          active: this.active(),
        });
        this.notice.set(`Usuario ${created.username} creado.`);
      }
      this.editingId.set(null);
      this.fullName.set('');
      this.username.set('');
      this.email.set('');
      this.role.set('HUESPED');
      this.active.set(true);
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'No se pudo guardar el usuario.',
      );
    }
  }

  protected toggleStatus(user: ManagedUser): void {
    this.clearFeedback();
    const updated = this.usersService.toggleActive(user.id);
    this.notice.set(
      `Usuario ${updated.username} marcado como ${updated.active ? 'Activo' : 'Inactivo'}.`,
    );
  }

  protected askDelete(user: ManagedUser): void {
    this.clearFeedback();
    this.confirmDeleteId.set(user.id);
  }

  protected cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  protected confirmDelete(user: ManagedUser): void {
    this.clearFeedback();
    this.usersService.remove(user.id);
    this.confirmDeleteId.set(null);
    if (this.editingId() === user.id) {
      this.editingId.set(null);
    }
    this.notice.set(`Usuario ${user.username} eliminado.`);
  }

  private clearFeedback(): void {
    this.error.set('');
    this.notice.set('');
  }
}
