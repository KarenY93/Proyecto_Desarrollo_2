import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthUser, JwtPayload, LoginResponse } from './auth.types.js';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './jwt.util.js';

interface StoredUser extends AuthUser {
  passwordHash: string;
}

const DEFAULT_EXPIRES_IN = 28800; // 8 horas

@Injectable()
export class AuthService {
  private readonly users: StoredUser[];

  constructor() {
    const defaultPassword = process.env.DEMO_USER_PASSWORD ?? 'bahia123';
    this.users = [
      {
        id: 'usr-admin',
        username: 'admin.A',
        fullName: 'Administrador General',
        email: 'admin@hotelbahia.co',
        role: 'ADMINISTRADOR',
        passwordHash: hashPassword(defaultPassword, 'salt-admin'),
      },
      {
        id: 'usr-rosa',
        username: 'rosa.R',
        fullName: 'Rosa Martínez',
        email: 'rosa.recepcion@hotelbahia.co',
        role: 'RECEPCIONISTA',
        passwordHash: hashPassword(defaultPassword, 'salt-rosa'),
      },
      {
        id: 'usr-ana',
        username: 'ana.H',
        fullName: 'Ana Pérez',
        email: 'ana.perez@correo.com',
        role: 'HUESPED',
        passwordHash: hashPassword(defaultPassword, 'salt-ana'),
      },
    ];
  }

  login(username: string, password: string): LoginResponse {
    const normalized = username.trim().toLowerCase();
    const found = this.users.find(
      (u) =>
        u.username.toLowerCase() === normalized ||
        u.email.toLowerCase() === normalized,
    );
    if (!found || !verifyPassword(password, found.passwordHash)) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const accessToken = signJwt(
      { sub: found.id, username: found.username, role: found.role },
      this.getSecret(),
      DEFAULT_EXPIRES_IN,
    );

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: DEFAULT_EXPIRES_IN,
      user: this.toPublicUser(found),
    };
  }

  verifyToken(token: string): JwtPayload {
    const payload = verifyJwt(token, this.getSecret());
    if (!payload) {
      throw new UnauthorizedException('Token inválido o expirado.');
    }
    return payload;
  }

  listUsers(): AuthUser[] {
    return this.users.map((u) => this.toPublicUser(u));
  }

  private getSecret(): string {
    return process.env.JWT_SECRET ?? 'hotel-bahia-dev-secret-change-in-prod';
  }

  private toPublicUser(user: StoredUser): AuthUser {
    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    };
  }
}
