import {
  BadRequestException,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AuthController } from './auth.controller.js';
import {
  parseCreateInvite,
  parseForgotPassword,
  parseLogin,
  parseRegister,
  parseResetPassword,
  parseUpdateRole,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from './jwt-auth.guard.js';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './jwt.util.js';
import { RolesGuard } from './roles.guard.js';

function makeContext(req: AuthenticatedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('Auth module (RF-08 JWT, registration, invites, recovery)', () => {
  it('signs and verifies HS256 JWT tokens and rejects tampered or expired tokens', () => {
    const token = signJwt(
      { sub: 'usr-1', username: 'admin', role: 'ADMINISTRADOR' },
      'secret-key',
      60,
      1000,
    );
    const verified = verifyJwt(token, 'secret-key', 1030);
    expect(verified?.sub).toBe('usr-1');
    expect(verified?.role).toBe('ADMINISTRADOR');

    expect(verifyJwt(token, 'wrong-secret', 1030)).toBeNull();
    expect(verifyJwt(token, 'secret-key', 1060)).toBeNull();
    expect(verifyJwt('not-a-jwt', 'secret-key')).toBeNull();
    expect(verifyJwt(`${token}tampered`, 'secret-key', 1030)).toBeNull();
  });

  it('hashes and verifies passwords safely', () => {
    const hashed = hashPassword('bahia123', 'salt-test');
    expect(verifyPassword('bahia123', hashed)).toBe(true);
    expect(verifyPassword('wrong', hashed)).toBe(false);
    expect(verifyPassword('bahia123', 'malformed')).toBe(false);
  });

  it('validates login, register, recovery, invite and role DTOs', () => {
    expect(parseLogin({ username: ' ana ', password: '123' })).toEqual({
      username: 'ana',
      password: '123',
    });
    expect(() => parseLogin(null)).toThrow(BadRequestException);
    expect(() => parseLogin({ username: '', password: '123' })).toThrow(
      BadRequestException,
    );
    expect(() => parseLogin({ username: 'ana', password: '' })).toThrow(
      BadRequestException,
    );

    expect(() =>
      parseRegister({
        fullName: 'Test',
        username: 'a b',
        email: 'a@b.com',
        password: 'password1',
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseRegister({
        fullName: 'Test',
        username: 'user1',
        email: 'bad-email',
        password: 'password1',
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseRegister({
        fullName: 'Test',
        username: 'user1',
        email: 'u@b.com',
        password: '123',
      }),
    ).toThrow(BadRequestException);

    expect(parseForgotPassword({ identifier: 'ana' })).toEqual({
      identifier: 'ana',
    });
    expect(() =>
      parseResetPassword({ identifier: 'ana', code: '123456', newPassword: '123' }),
    ).toThrow(BadRequestException);
    expect(parseCreateInvite({ role: 'recepcionista' })).toEqual({
      role: 'RECEPCIONISTA',
    });
    expect(() => parseCreateInvite({ role: 'HUESPED' })).toThrow(
      BadRequestException,
    );
    expect(parseUpdateRole({ role: 'administrador' })).toEqual({
      role: 'ADMINISTRADOR',
    });
    expect(() => parseUpdateRole({ role: 'INVALID' })).toThrow(
      BadRequestException,
    );
  });

  it('logs in seeded users with clean usernames or email and rejects invalid credentials', () => {
    const service = new AuthService();
    const res = service.login('rosa', 'bahia123');
    expect(res.tokenType).toBe('Bearer');
    expect(res.user.role).toBe('RECEPCIONISTA');

    const byEmail = service.login('admin@hotelbahia.co', 'bahia123');
    expect(byEmail.user.role).toBe('ADMINISTRADOR');

    expect(() => service.login('rosa', 'bad-pass')).toThrow(
      UnauthorizedException,
    );
    expect(() => service.login('unknown', 'bahia123')).toThrow(
      UnauthorizedException,
    );
    expect(() => service.verifyToken('invalid.token.value')).toThrow(
      UnauthorizedException,
    );
  });

  it('registers guests publicly and assigns receptionist role via one-time invite code', () => {
    const service = new AuthService();
    const guest = service.register({
      fullName: 'Carlos Ruiz',
      username: 'carlos',
      email: 'carlos@correo.com',
      password: 'clave segura',
    });
    expect(guest.user.role).toBe('HUESPED');
    expect(service.login('carlos', 'clave segura').user.username).toBe('carlos');

    expect(() =>
      service.register({
        fullName: 'Otro',
        username: 'carlos',
        email: 'otro@correo.com',
        password: 'clave segura',
      }),
    ).toThrow(ConflictException);
    expect(() =>
      service.register({
        fullName: 'Otro',
        username: 'otro',
        email: 'carlos@correo.com',
        password: 'clave segura',
      }),
    ).toThrow(ConflictException);

    const invite = service.createInvite('RECEPCIONISTA', 'admin');
    expect(invite.code).toMatch(/^INV-REC-/);
    expect(service.listInvites().length).toBe(1);

    const rec = service.register({
      fullName: 'Laura Recepción',
      username: 'laura',
      email: 'laura@hotelbahia.co',
      password: 'clave segura',
      inviteCode: invite.code,
    });
    expect(rec.user.role).toBe('RECEPCIONISTA');

    // Invite cannot be reused
    expect(() =>
      service.register({
        fullName: 'Intruso',
        username: 'intruso',
        email: 'intruso@correo.com',
        password: 'clave segura',
        inviteCode: invite.code,
      }),
    ).toThrow(ConflictException);

    expect(() =>
      service.register({
        fullName: 'Malo',
        username: 'malo',
        email: 'malo@correo.com',
        password: 'clave segura',
        inviteCode: 'INV-REC-NOEXISTE',
      }),
    ).toThrow(BadRequestException);
  });

  it('recovers and resets password with a 6-digit temporary code', () => {
    const service = new AuthService();
    const unknown = service.forgotPassword('noexiste@correo.com');
    expect(unknown.demoResetCode).toBeUndefined();

    const recovery = service.forgotPassword('ana');
    expect(recovery.demoResetCode).toMatch(/^\d{6}$/);

    expect(() =>
      service.resetPassword('ana', '000000', 'nueva123'),
    ).toThrow(BadRequestException);

    const reset = service.resetPassword(
      'ana',
      recovery.demoResetCode!,
      'nueva123',
    );
    expect(reset.message).toContain('actualizada');
    expect(service.login('ana', 'nueva123').user.username).toBe('ana');
    expect(() => service.login('ana', 'bahia123')).toThrow(
      UnauthorizedException,
    );
  });

  it('enforces guards and supports admin role update and invite creation via controller', () => {
    const service = new AuthService();
    const controller = new AuthController(service);
    const jwtGuard = new JwtAuthGuard(service);

    const loginRes = controller.login({ username: 'ana', password: 'bahia123' });
    const req: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${loginRes.accessToken}` },
    };
    expect(jwtGuard.canActivate(makeContext(req))).toBe(true);
    expect(controller.me(req).username).toBe('ana');
    expect(() =>
      jwtGuard.canActivate(makeContext({ headers: {} })),
    ).toThrow(UnauthorizedException);

    const reflectorAdmin = {
      getAllAndOverride: () => ['ADMINISTRADOR'],
    } as unknown as Reflector;
    const rolesGuard = new RolesGuard(reflectorAdmin);
    expect(() => rolesGuard.canActivate(makeContext(req))).toThrow(
      ForbiddenException,
    );

    const adminLogin = controller.login({
      username: 'admin',
      password: 'bahia123',
    });
    const adminReq: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${adminLogin.accessToken}` },
    };
    jwtGuard.canActivate(makeContext(adminReq));
    expect(rolesGuard.canActivate(makeContext(adminReq))).toBe(true);
    expect(controller.users().length).toBe(3);

    const updated = controller.updateUserRole('usr-ana', {
      role: 'RECEPCIONISTA',
    });
    expect(updated.role).toBe('RECEPCIONISTA');
    expect(() =>
      controller.updateUserRole('usr-none', { role: 'HUESPED' }),
    ).toThrow(NotFoundException);

    const inv = controller.createInvite({ role: 'RECEPCIONISTA' }, adminReq);
    expect(inv.createdBy).toBe('admin');
    expect(controller.invites().length).toBe(1);

    const reg = controller.register({
      fullName: 'Nuevo',
      username: 'nuevo',
      email: 'nuevo@correo.com',
      password: 'password123',
    });
    expect(reg.user.role).toBe('HUESPED');
    const fp = controller.forgotPassword({ identifier: 'nuevo' });
    expect(fp.demoResetCode).toBeTruthy();
    const rp = controller.resetPassword({
      identifier: 'nuevo',
      code: fp.demoResetCode!,
      newPassword: 'password456',
    });
    expect(rp.message).toContain('actualizada');
  });
});
