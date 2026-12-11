import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  parseCreateInvite,
  parseForgotPassword,
  parseLogin,
  parseRegister,
  parseResetPassword,
  parseUpdateRole,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import type {
  AuthUser,
  ForgotPasswordResponse,
  JwtPayload,
  LoginResponse,
  ResetPasswordResponse,
  RoleInvite,
} from './auth.types.js';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from './jwt-auth.guard.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

@Controller('api/auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown): LoginResponse {
    const dto = parseLogin(body);
    return this.auth.login(dto.username, dto.password);
  }

  @Post('register')
  @HttpCode(201)
  register(@Body() body: unknown): LoginResponse {
    return this.auth.register(parseRegister(body));
  }

  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(@Body() body: unknown): ForgotPasswordResponse {
    const dto = parseForgotPassword(body);
    return this.auth.forgotPassword(dto.identifier);
  }

  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() body: unknown): ResetPasswordResponse {
    const dto = parseResetPassword(body);
    return this.auth.resetPassword(dto.identifier, dto.code, dto.newPassword);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthenticatedRequest): JwtPayload {
    return req.user as JwtPayload;
  }

  @Get('users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  users(): AuthUser[] {
    return this.auth.listUsers();
  }

  @Patch('users/:id/role')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  updateUserRole(
    @Param('id') id: string,
    @Body() body: unknown,
  ): AuthUser {
    return this.auth.updateUserRole(id, parseUpdateRole(body).role);
  }

  @Get('invites')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  invites(): RoleInvite[] {
    return this.auth.listInvites();
  }

  @Post('invites')
  @HttpCode(201)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  createInvite(
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ): RoleInvite {
    const dto = parseCreateInvite(body);
    return this.auth.createInvite(dto.role, req.user?.username ?? 'admin');
  }
}
