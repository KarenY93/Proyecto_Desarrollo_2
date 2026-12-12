import { BadRequestException } from '@nestjs/common';
import type { StaffRole, UserRole } from './auth.types.js';

const ALL_ROLES: readonly UserRole[] = [
  'HUESPED',
  'RECEPCIONISTA',
  'ADMINISTRADOR',
];

const STAFF_ROLES: readonly StaffRole[] = ['RECEPCIONISTA', 'ADMINISTRADOR'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginDto {
  username: string;
  password: string;
}

export interface RegisterDto {
  fullName: string;
  username: string;
  email: string;
  password: string;
  inviteCode?: string;
}

export interface ForgotPasswordDto {
  identifier: string;
}

export interface ResetPasswordDto {
  identifier: string;
  code: string;
  newPassword: string;
}

export interface CreateInviteDto {
  role: StaffRole;
}

export interface UpdateRoleDto {
  role: UserRole;
}

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new BadRequestException(
      'El cuerpo de la solicitud debe ser un objeto JSON.',
    );
  }
  return body as Record<string, unknown>;
}

function readRequiredString(obj: Record<string, unknown>, key: string): string {
  const value = obj[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new BadRequestException(`El campo "${key}" es obligatorio.`);
  }
  return value.trim();
}

export function parseLogin(body: unknown): LoginDto {
  const obj = asObject(body);
  const username = readRequiredString(obj, 'username');
  const password = obj['password'];
  if (typeof password !== 'string' || password === '') {
    throw new BadRequestException('El campo "password" es obligatorio.');
  }
  return { username, password };
}

export function parseRegister(body: unknown): RegisterDto {
  const obj = asObject(body);
  const fullName = readRequiredString(obj, 'fullName');
  const username = readRequiredString(obj, 'username');
  const email = readRequiredString(obj, 'email').toLowerCase();
  const password = obj['password'];

  if (username.length < 3 || /\s/.test(username)) {
    throw new BadRequestException(
      'El usuario debe tener al menos 3 caracteres y no contener espacios.',
    );
  }
  if (!EMAIL_REGEX.test(email)) {
    throw new BadRequestException('El correo electrónico no es válido.');
  }
  if (typeof password !== 'string' || password.length < 6) {
    throw new BadRequestException(
      'La contraseña debe tener al menos 6 caracteres.',
    );
  }

  const rawInvite = obj['inviteCode'];
  const inviteCode =
    typeof rawInvite === 'string' && rawInvite.trim() !== ''
      ? rawInvite.trim().toUpperCase()
      : undefined;

  return { fullName, username, email, password, inviteCode };
}

export function parseForgotPassword(body: unknown): ForgotPasswordDto {
  const obj = asObject(body);
  return { identifier: readRequiredString(obj, 'identifier') };
}

export function parseResetPassword(body: unknown): ResetPasswordDto {
  const obj = asObject(body);
  const identifier = readRequiredString(obj, 'identifier');
  const code = readRequiredString(obj, 'code');
  const newPassword = obj['newPassword'];
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    throw new BadRequestException(
      'La nueva contraseña debe tener al menos 6 caracteres.',
    );
  }
  return { identifier, code, newPassword };
}

export function parseCreateInvite(body: unknown): CreateInviteDto {
  const obj = asObject(body);
  const role = readRequiredString(obj, 'role').toUpperCase();
  if (!STAFF_ROLES.includes(role as StaffRole)) {
    throw new BadRequestException(
      `El rol de invitación debe ser: ${STAFF_ROLES.join(' o ')}.`,
    );
  }
  return { role: role as StaffRole };
}

export function parseUpdateRole(body: unknown): UpdateRoleDto {
  const obj = asObject(body);
  const role = readRequiredString(obj, 'role').toUpperCase();
  if (!ALL_ROLES.includes(role as UserRole)) {
    throw new BadRequestException(
      `El rol debe ser uno de: ${ALL_ROLES.join(', ')}.`,
    );
  }
  return { role: role as UserRole };
}
