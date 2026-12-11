import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { JwtPayload } from './auth.types.js';
import { AuthService } from './auth.service.js';

export interface AuthenticatedRequest {
  headers?: { authorization?: string };
  user?: JwtPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = req.headers?.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException(
        'Se requiere un token Bearer en el encabezado Authorization.',
      );
    }
    req.user = this.auth.verifyToken(token);
    return true;
  }
}
