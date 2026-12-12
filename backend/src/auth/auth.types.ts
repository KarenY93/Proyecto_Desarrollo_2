export type UserRole = 'HUESPED' | 'RECEPCIONISTA' | 'ADMINISTRADOR';

export type StaffRole = 'RECEPCIONISTA' | 'ADMINISTRADOR';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface JwtPayload {
  sub: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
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

export interface ForgotPasswordResponse {
  message: string;
  expiresInMinutes: number;
  demoResetCode?: string;
}

export interface ResetPasswordResponse {
  message: string;
}
