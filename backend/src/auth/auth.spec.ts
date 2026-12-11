import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AuthController } from './auth.controller.js';
import { parseLogin } from './auth.dto.js';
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

describe('Auth module (RF-08 JWT)', () => {
  it('signs and verifies HS256 JWT tokens and rejects tampered or expired tokens', () => {
    const token = signJwt(
      { sub: 'usr-1', username: 'admin.A', role: 'ADMINISTRADOR' },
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

  it('validates login DTO inputs', () => {
    expect(parseLogin({ username: ' ana.H ', password: '123' })).toEqual({
      username: 'ana.H',
      password: '123',
    });
    expect(() => parseLogin(null)).toThrow(BadRequestException);
    expect(() => parseLogin({ username: '', password: '123' })).toThrow(
      BadRequestException,
    );
    expect(() => parseLogin({ username: 'ana.H', password: '' })).toThrow(
      BadRequestException,
    );
  });

  it('logs in seeded users by username or email and rejects invalid credentials', () => {
    const service = new AuthService();
    const res = service.login('rosa.R', 'bahia123');
    expect(res.tokenType).toBe('Bearer');
    expect(res.user.role).toBe('RECEPCIONISTA');

    const payload = service.verifyToken(res.accessToken);
    expect(payload.username).toBe('rosa.R');
    expect(payload.role).toBe('RECEPCIONISTA');

    const byEmail = service.login('admin@hotelbahia.co', 'bahia123');
    expect(byEmail.user.role).toBe('ADMINISTRADOR');

    expect(() => service.login('rosa.R', 'bad-pass')).toThrow(
      UnauthorizedException,
    );
    expect(() => service.login('unknown.H', 'bahia123')).toThrow(
      UnauthorizedException,
    );
    expect(() => service.verifyToken('invalid.token.value')).toThrow(
      UnauthorizedException,
    );
  });

  it('enforces JwtAuthGuard and RolesGuard on controller endpoints', () => {
    const service = new AuthService();
    const controller = new AuthController(service);
    const jwtGuard = new JwtAuthGuard(service);

    const loginRes = controller.login({ username: 'ana.H', password: 'bahia123' });
    const req: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${loginRes.accessToken}` },
    };
    expect(jwtGuard.canActivate(makeContext(req))).toBe(true);
    expect(controller.me(req).username).toBe('ana.H');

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
      username: 'admin.A',
      password: 'bahia123',
    });
    const adminReq: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${adminLogin.accessToken}` },
    };
    jwtGuard.canActivate(makeContext(adminReq));
    expect(rolesGuard.canActivate(makeContext(adminReq))).toBe(true);
    expect(controller.users().length).toBe(3);

    const reflectorOpen = {
      getAllAndOverride: () => undefined,
    } as unknown as Reflector;
    expect(new RolesGuard(reflectorOpen).canActivate(makeContext(req))).toBe(true);
  });
});
