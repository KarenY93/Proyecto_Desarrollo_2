import { HttpClient } from '@angular/common/http';
import {
  Injectable,
  InjectionToken,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Observable, map, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { APP_CONFIG } from '../app-config';
import {
  LoginResponse,
  Role,
  Session,
  decodeJwtPayload,
  normalizeRole,
} from './auth.models';

export interface RegisterPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  inviteCode?: string;
}

export interface ForgotPasswordResult {
  message: string;
  expiresInMinutes: number;
  demoResetCode?: string;
}

export interface ResetPasswordResult {
  message: string;
}

/** Activa el login simulado de desarrollo (reemplazable en pruebas). */
export const MOCK_AUTH = new InjectionToken<boolean>('MOCK_AUTH', {
  providedIn: 'root',
  factory: () => environment.mockAuth,
});

const STORAGE_KEY = 'hotel-bahia.session';
const MOCK_SUFFIX_ROLES: Record<string, Role> = {
  H: 'HUESPED',
  R: 'RECEPCIONISTA',
  A: 'ADMINISTRADOR',
};

const MOCK_CLEAN_USERS: Record<string, Role> = {
  ana: 'HUESPED',
  rosa: 'RECEPCIONISTA',
  admin: 'ADMINISTRADOR',
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);
  private readonly mockAuth = inject(MOCK_AUTH);

  private readonly state = signal<Session | null>(this.restore());
  readonly session = this.state.asReadonly();
  readonly isLoggedIn = computed(() => this.state() !== null);
  readonly role = computed(() => this.state()?.role ?? null);

  login(username: string, password: string): Observable<Session> {
    const user = username.trim();
    if (!user || !password) {
      return throwError(() => new Error('Ingresa tu usuario y contraseña.'));
    }
    const request = this.mockAuth
      ? this.mockLogin(user)
      : this.apiLogin(user, password);
    return request.pipe(map((session) => this.save(session)));
  }

  register(payload: RegisterPayload): Observable<Session> {
    return this.http
      .post<LoginResponse>(`${this.config.apiUrl}/api/auth/register`, payload)
      .pipe(
        map((res) => this.sessionFromResponse(res, payload.username)),
        map((session) => this.save(session)),
      );
  }

  forgotPassword(identifier: string): Observable<ForgotPasswordResult> {
    return this.http.post<ForgotPasswordResult>(
      `${this.config.apiUrl}/api/auth/forgot-password`,
      { identifier: identifier.trim() },
    );
  }

  resetPassword(
    identifier: string,
    code: string,
    newPassword: string,
  ): Observable<ResetPasswordResult> {
    return this.http.post<ResetPasswordResult>(
      `${this.config.apiUrl}/api/auth/reset-password`,
      {
        identifier: identifier.trim(),
        code: code.trim(),
        newPassword,
      },
    );
  }

  logout(): void {
    this.state.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin almacenamiento no hay nada que borrar.
    }
  }

  hasRole(...roles: Role[]): boolean {
    const current = this.role();
    return current !== null && roles.includes(current);
  }

  private apiLogin(username: string, password: string): Observable<Session> {
    return this.http
      .post<LoginResponse>(`${this.config.apiUrl}/api/auth/login`, {
        username,
        password,
      })
      .pipe(map((res) => this.sessionFromResponse(res, username)));
  }

  private sessionFromResponse(res: LoginResponse, fallbackUser: string): Session {
    const token = res.accessToken ?? res.access_token ?? res.token;
    if (!token) {
      throw new Error('La respuesta del servidor no incluye un token.');
    }
    const payload = decodeJwtPayload(token);
    const role = normalizeRole(res.user?.role ?? payload?.role);
    if (!role) {
      throw new Error('Tu cuenta no tiene un rol válido.');
    }
    return {
      token,
      username:
        res.user?.username ??
        payload?.username ??
        payload?.sub ??
        fallbackUser,
      role,
      mock: false,
    } satisfies Session;
  }

  /** Solo desarrollo: permite entrar con admin, rosa o ana sin levantar el backend. */
  private mockLogin(username: string): Observable<Session> {
    const clean = username.toLowerCase();
    const directRole = MOCK_CLEAN_USERS[clean];
    const suffix = username.split('.').pop()?.toUpperCase() ?? '';
    const suffixRole = username.includes('.') ? MOCK_SUFFIX_ROLES[suffix] : undefined;
    const role = directRole ?? suffixRole;
    if (!role) {
      return throwError(
        () =>
          new Error(
            'Usuario demo no reconocido. Usa ana, rosa o admin.',
          ),
      );
    }
    return of({ token: 'mock-session', username, role, mock: true });
  }

  private save(session: Session): Session {
    this.state.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // La sesión dura mientras la pestaña esté abierta.
    }
    return session;
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const session = JSON.parse(raw) as Session;
      if (!normalizeRole(session.role) || !session.token) {
        return null;
      }
      if (session.mock && !this.mockAuth) {
        return null;
      }
      const exp = decodeJwtPayload(session.token)?.exp;
      if (exp !== undefined && exp * 1000 <= Date.now()) {
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }
}
