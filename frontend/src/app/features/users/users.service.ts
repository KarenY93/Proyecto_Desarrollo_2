import { Injectable, signal } from '@angular/core';
import {
  ManagedUser,
  SEED_USERS,
  SaveUserPayload,
  normalizeUsernameForRole,
} from './users.models';

const STORAGE_KEY = 'hotel-bahia.managed-users';

/**
 * Gestión local de usuarios mientras el backend expone el módulo /api/users (RF-08).
 * Mantiene la interfaz desacoplada para conectar con HTTP sin cambiar el componente.
 */
@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly state = signal<ManagedUser[]>(this.restore());
  readonly users = this.state.asReadonly();

  create(payload: SaveUserPayload): ManagedUser {
    const username = normalizeUsernameForRole(payload.username, payload.role);
    const email = payload.email.trim().toLowerCase();
    this.assertUnique(username, email, null);

    const created: ManagedUser = {
      id: `usr-${Date.now().toString(36)}`,
      fullName: payload.fullName.trim(),
      username,
      email,
      role: payload.role,
      active: payload.active,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    this.persist([created, ...this.state()]);
    return created;
  }

  update(id: string, payload: SaveUserPayload): ManagedUser {
    const existing = this.state().find((u) => u.id === id);
    if (!existing) {
      throw new Error('No se encontró el usuario a actualizar.');
    }
    const username = normalizeUsernameForRole(payload.username, payload.role);
    const email = payload.email.trim().toLowerCase();
    this.assertUnique(username, email, id);

    const updated: ManagedUser = {
      ...existing,
      fullName: payload.fullName.trim(),
      username,
      email,
      role: payload.role,
      active: payload.active,
    };
    this.persist(this.state().map((u) => (u.id === id ? updated : u)));
    return updated;
  }

  toggleActive(id: string): ManagedUser {
    const existing = this.state().find((u) => u.id === id);
    if (!existing) {
      throw new Error('Usuario no encontrado.');
    }
    const updated: ManagedUser = { ...existing, active: !existing.active };
    this.persist(this.state().map((u) => (u.id === id ? updated : u)));
    return updated;
  }

  remove(id: string): void {
    this.persist(this.state().filter((u) => u.id !== id));
  }

  resetDemo(): void {
    this.persist(SEED_USERS.map((u) => ({ ...u })));
  }

  private assertUnique(
    username: string,
    email: string,
    ignoreId: string | null,
  ): void {
    for (const u of this.state()) {
      if (u.id === ignoreId) {
        continue;
      }
      if (u.username.toLowerCase() === username.toLowerCase()) {
        throw new Error(`Ya existe un usuario con el identificador "${username}".`);
      }
      if (u.email.toLowerCase() === email.toLowerCase()) {
        throw new Error(`Ya existe un usuario registrado con el correo "${email}".`);
      }
    }
  }

  private persist(next: ManagedUser[]): void {
    this.state.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Sin almacenamiento persistente se conserva en memoria de sesión.
    }
  }

  private restore(): ManagedUser[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return SEED_USERS.map((u) => ({ ...u }));
      }
      const parsed = JSON.parse(raw) as ManagedUser[];
      return Array.isArray(parsed) && parsed.length > 0
        ? parsed
        : SEED_USERS.map((u) => ({ ...u }));
    } catch {
      return SEED_USERS.map((u) => ({ ...u }));
    }
  }
}
