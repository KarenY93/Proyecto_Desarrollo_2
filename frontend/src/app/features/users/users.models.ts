import type { Role } from '../../core/auth/auth.models';

export interface ManagedUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

export interface SaveUserPayload {
  fullName: string;
  username: string;
  email: string;
  role: Role;
  active: boolean;
}

export const ROLE_SUFFIX: Record<Role, string> = {
  HUESPED: '.H',
  RECEPCIONISTA: '.R',
  ADMINISTRADOR: '.A',
};

export const ALL_ROLES: readonly Role[] = [
  'HUESPED',
  'RECEPCIONISTA',
  'ADMINISTRADOR',
];

export const SEED_USERS: readonly ManagedUser[] = [
  {
    id: 'usr-admin',
    fullName: 'Administrador General',
    username: 'admin.A',
    email: 'admin@hotelbahia.co',
    role: 'ADMINISTRADOR',
    active: true,
    createdAt: '2026-11-01',
  },
  {
    id: 'usr-rosa',
    fullName: 'Rosa Martínez',
    username: 'rosa.R',
    email: 'rosa.recepcion@hotelbahia.co',
    role: 'RECEPCIONISTA',
    active: true,
    createdAt: '2026-11-05',
  },
  {
    id: 'usr-ana',
    fullName: 'Ana Pérez',
    username: 'ana.H',
    email: 'ana.perez@correo.com',
    role: 'HUESPED',
    active: true,
    createdAt: '2026-11-12',
  },
];

/** Asegura que el nombre de usuario lleve el sufijo de rol (.H, .R, .A). */
export function normalizeUsernameForRole(raw: string, role: Role): string {
  const base = raw.trim().replace(/\.[HRAhra]$/, '');
  return base ? `${base}${ROLE_SUFFIX[role]}` : '';
}
