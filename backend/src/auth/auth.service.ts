import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { RegisterDto } from './auth.dto.js';
import type {
  AuthUser,
  ForgotPasswordResponse,
  JwtPayload,
  LoginResponse,
  ResetPasswordResponse,
  RoleInvite,
  StaffRole,
  UserRole,
} from './auth.types.js';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './jwt.util.js';

interface StoredUser extends AuthUser {
  passwordHash: string;
}

interface PasswordResetRecord {
  userId: string;
  code: string;
  expiresAtMs: number;
}

const DEFAULT_EXPIRES_IN = 28800; // 8 horas
const RESET_TTL_MINUTES = 15;
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly users: StoredUser[];
  private readonly invites = new Map<string, RoleInvite>();
  private readonly resets = new Map<string, PasswordResetRecord>();

  constructor() {
    const defaultPassword = process.env.DEMO_USER_PASSWORD ?? 'bahia123';
    this.users = [
      {
        id: 'usr-admin',
        username: 'admin',
        fullName: 'Administrador General',
        email: 'admin@hotelbahia.co',
        role: 'ADMINISTRADOR',
        createdAt: '2026-11-01',
        passwordHash: hashPassword(defaultPassword, 'salt-admin'),
      },
      {
        id: 'usr-rosa',
        username: 'rosa',
        fullName: 'Rosa Martínez',
        email: 'rosa.recepcion@hotelbahia.co',
        role: 'RECEPCIONISTA',
        createdAt: '2026-11-05',
        passwordHash: hashPassword(defaultPassword, 'salt-rosa'),
      },
      {
        id: 'usr-ana',
        username: 'ana',
        fullName: 'Ana Pérez',
        email: 'ana.perez@correo.com',
        role: 'HUESPED',
        createdAt: '2026-11-12',
        passwordHash: hashPassword(defaultPassword, 'salt-ana'),
      },
    ];
  }

  login(username: string, password: string): LoginResponse {
    const found = this.findByIdentifier(username);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }
    return this.buildLoginResponse(found);
  }

  register(dto: RegisterDto, now: Date = new Date()): LoginResponse {
    const usernameLower = dto.username.toLowerCase();
    const emailLower = dto.email.toLowerCase();
    if (this.users.some((u) => u.username.toLowerCase() === usernameLower)) {
      throw new ConflictException(
        `El nombre de usuario "${dto.username}" ya está en uso.`,
      );
    }
    if (this.users.some((u) => u.email.toLowerCase() === emailLower)) {
      throw new ConflictException(
        `Ya existe una cuenta registrada con el correo "${dto.email}".`,
      );
    }

    let role: UserRole = 'HUESPED';
    let inviteToConsume: RoleInvite | undefined;
    if (dto.inviteCode) {
      const invite = this.invites.get(dto.inviteCode);
      if (!invite) {
        throw new BadRequestException('El código de invitación no es válido.');
      }
      if (invite.usedAt) {
        throw new ConflictException('Este código de invitación ya fue utilizado.');
      }
      if (Date.parse(invite.expiresAt) <= now.getTime()) {
        throw new BadRequestException('Este código de invitación ha expirado.');
      }
      role = invite.role;
      inviteToConsume = invite;
    }

    const salt = randomBytes(8).toString('hex');
    const created: StoredUser = {
      id: `usr-${randomUUID().slice(0, 8)}`,
      username: dto.username,
      fullName: dto.fullName,
      email: emailLower,
      role,
      createdAt: now.toISOString().slice(0, 10),
      passwordHash: hashPassword(dto.password, salt),
    };
    this.users.push(created);

    if (inviteToConsume) {
      inviteToConsume.usedBy = created.username;
      inviteToConsume.usedAt = now.toISOString();
    }

    return this.buildLoginResponse(created);
  }

  forgotPassword(
    identifier: string,
    now: Date = new Date(),
  ): ForgotPasswordResponse {
    const found = this.findByIdentifier(identifier);
    if (!found) {
      return {
        message:
          'Si existe una cuenta asociada, generamos un código de recuperación válido por 15 minutos.',
        expiresInMinutes: RESET_TTL_MINUTES,
      };
    }

    const code = String(randomInt(100000, 1000000));
    this.resets.set(found.id, {
      userId: found.id,
      code,
      expiresAtMs: now.getTime() + RESET_TTL_MINUTES * 60 * 1000,
    });

    return {
      message:
        'Código de recuperación generado. Úsalo en los próximos 15 minutos para definir tu nueva contraseña.',
      expiresInMinutes: RESET_TTL_MINUTES,
      demoResetCode: code,
    };
  }

  resetPassword(
    identifier: string,
    code: string,
    newPassword: string,
    now: Date = new Date(),
  ): ResetPasswordResponse {
    const found = this.findByIdentifier(identifier);
    if (!found) {
      throw new BadRequestException('Código de recuperación inválido o expirado.');
    }
    const record = this.resets.get(found.id);
    if (
      !record ||
      record.code !== code.trim() ||
      record.expiresAtMs <= now.getTime()
    ) {
      throw new BadRequestException('Código de recuperación inválido o expirado.');
    }

    const salt = randomBytes(8).toString('hex');
    found.passwordHash = hashPassword(newPassword, salt);
    this.resets.delete(found.id);
    return { message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' };
  }

  createInvite(
    role: StaffRole,
    createdBy: string,
    now: Date = new Date(),
  ): RoleInvite {
    const prefix = role === 'RECEPCIONISTA' ? 'REC' : 'ADM';
    const token = randomBytes(3).toString('hex').toUpperCase();
    const code = `INV-${prefix}-${token}`;
    const invite: RoleInvite = {
      code,
      role,
      createdBy,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS).toISOString(),
    };
    this.invites.set(code, invite);
    return invite;
  }

  listInvites(): RoleInvite[] {
    return Array.from(this.invites.values());
  }

  updateUserRole(userId: string, role: UserRole): AuthUser {
    const found = this.users.find((u) => u.id === userId);
    if (!found) {
      throw new NotFoundException(`No existe el usuario "${userId}".`);
    }
    found.role = role;
    return this.toPublicUser(found);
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

  private findByIdentifier(identifier: string): StoredUser | undefined {
    const normalized = identifier.trim().toLowerCase();
    return this.users.find(
      (u) =>
        u.username.toLowerCase() === normalized ||
        u.email.toLowerCase() === normalized,
    );
  }

  private buildLoginResponse(user: StoredUser): LoginResponse {
    const accessToken = signJwt(
      { sub: user.id, username: user.username, role: user.role },
      this.getSecret(),
      DEFAULT_EXPIRES_IN,
    );
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: DEFAULT_EXPIRES_IN,
      user: this.toPublicUser(user),
    };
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
      createdAt: user.createdAt,
    };
  }
}
