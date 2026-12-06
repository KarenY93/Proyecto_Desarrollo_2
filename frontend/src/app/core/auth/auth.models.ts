export type Role = 'HUESPED' | 'RECEPCIONISTA' | 'ADMINISTRADOR';

export const ROLE_LABELS: Record<Role, string> = {
  HUESPED: 'Huésped',
  RECEPCIONISTA: 'Recepcionista',
  ADMINISTRADOR: 'Administrador',
};

export interface Session {
  token: string;
  username: string;
  role: Role;
  /** true si la sesión viene del login simulado de desarrollo. */
  mock: boolean;
}

/** Contrato supuesto de POST /api/auth/login (RF-08), a confirmar con quien haga el backend. */
export interface LoginResponse {
  accessToken?: string;
  access_token?: string;
  token?: string;
  user?: { username?: string; name?: string; role?: string };
}

export interface JwtPayload {
  sub?: string;
  username?: string;
  name?: string;
  role?: string;
  exp?: number;
}

/** Acepta variantes de nombre de rol (con/sin tilde, en inglés) y devuelve el rol interno. */
export function normalizeRole(value: unknown): Role | null {
  if (typeof value !== 'string') {
    return null;
  }
  const key = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  switch (key) {
    case 'HUESPED':
    case 'GUEST':
      return 'HUESPED';
    case 'RECEPCIONISTA':
    case 'RECEPTIONIST':
      return 'RECEPCIONISTA';
    case 'ADMINISTRADOR':
    case 'ADMIN':
      return 'ADMINISTRADOR';
    default:
      return null;
  }
}

/** Lee el payload de un JWT sin verificarlo (la verificación es del backend). */
export function decodeJwtPayload(token: string): JwtPayload | null {
  const part = token.split('.')[1];
  if (!part) {
    return null;
  }
  try {
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as JwtPayload;
  } catch {
    return null;
  }
}
