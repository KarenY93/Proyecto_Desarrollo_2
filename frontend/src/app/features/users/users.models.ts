import type { Role } from '../../core/auth/auth.models';

export type StaffRole = 'RECEPCIONISTA' | 'ADMINISTRADOR';

export interface ManagedUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface RoleInvite {
  code: string;
  role: StaffRole;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  usedBy?: string;
  usedAt?: string;
}

export const ALL_ROLES: readonly Role[] = [
  'HUESPED',
  'RECEPCIONISTA',
  'ADMINISTRADOR',
];

export const STAFF_ROLES: readonly StaffRole[] = [
  'RECEPCIONISTA',
  'ADMINISTRADOR',
];
