import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ROLE_LABELS, Role } from '../../core/auth/auth.models';
import { I18nService } from '../../core/i18n/i18n.service';
import { UsersApiService } from './users-api.service';
import {
  ALL_ROLES,
  ManagedUser,
  RoleInvite,
  STAFF_ROLES,
  StaffRole,
} from './users.models';

export type UserRoleFilter = 'TODOS' | Role;

@Component({
  selector: 'app-users-page',
  imports: [FormsModule],
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.css',
})
export class UsersPageComponent implements OnInit {
  private readonly api = inject(UsersApiService);
  protected readonly i18n = inject(I18nService);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roles = ALL_ROLES;
  protected readonly staffRoles = STAFF_ROLES;

  protected readonly users = signal<ManagedUser[]>([]);
  protected readonly invites = signal<RoleInvite[]>([]);
  protected readonly roleFilter = signal<UserRoleFilter>('TODOS');
  protected readonly searchQuery = signal('');

  protected readonly inviteRole = signal<StaffRole>('RECEPCIONISTA');
  protected readonly copiedCode = signal<string | null>(null);

  protected readonly loading = signal(false);
  protected readonly creatingInvite = signal(false);
  protected readonly busyUserId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected readonly counts = computed(() => {
    const list = this.users();
    return {
      total: list.length,
      huespedes: list.filter((u) => u.role === 'HUESPED').length,
      recepcionistas: list.filter((u) => u.role === 'RECEPCIONISTA').length,
      administradores: list.filter((u) => u.role === 'ADMINISTRADOR').length,
      invitacionesActivas: this.invites().filter((i) => !i.usedAt).length,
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

  ngOnInit(): void {
    this.loadData();
  }

  protected loadData(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      users: this.api.listUsers(),
      invites: this.api.listInvites(),
    }).subscribe({
      next: ({ users, invites }) => {
        this.users.set(users);
        this.invites.set(invites);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(
          this.extractError(
            err,
            'No se pudieron cargar los usuarios. Inicia sesión con el backend activo.',
          ),
        );
        this.loading.set(false);
      },
    });
  }

  protected setRoleFilter(next: UserRoleFilter): void {
    this.roleFilter.set(next);
  }

  protected changeRole(user: ManagedUser, nextRole: Role): void {
    if (nextRole === user.role) {
      return;
    }
    this.clearFeedback();
    this.busyUserId.set(user.id);
    this.api.updateUserRole(user.id, nextRole).subscribe({
      next: (updated) => {
        this.users.update((list) =>
          list.map((u) => (u.id === updated.id ? updated : u)),
        );
        this.busyUserId.set(null);
        this.notice.set(
          `Rol de ${updated.username} actualizado a ${this.roleLabels[updated.role]}.`,
        );
      },
      error: (err) => {
        this.busyUserId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo actualizar el rol del usuario.'),
        );
      },
    });
  }

  protected generateInvite(): void {
    this.clearFeedback();
    this.creatingInvite.set(true);
    this.api.createInvite(this.inviteRole()).subscribe({
      next: (invite) => {
        this.invites.update((list) => [invite, ...list]);
        this.creatingInvite.set(false);
        this.notice.set(
          `Código de invitación generado para ${this.roleLabels[invite.role]}: ${invite.code}`,
        );
      },
      error: (err) => {
        this.creatingInvite.set(false);
        this.error.set(
          this.extractError(err, 'No se pudo generar el código de invitación.'),
        );
      },
    });
  }

  protected copyCode(code: string): void {
    this.copiedCode.set(code);
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // Sin permisos de portapapeles igualmente marcamos el código seleccionado.
    }
  }

  private clearFeedback(): void {
    this.error.set('');
    this.notice.set('');
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(msg) && msg.length > 0) {
        return msg.join(' ');
      }
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
    return fallback;
  }
}
