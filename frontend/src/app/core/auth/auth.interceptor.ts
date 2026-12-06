import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_CONFIG } from '../app-config';
import { AuthService } from './auth.service';

/** Agrega el JWT a las llamadas al backend (nunca a otros orígenes). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(AuthService).session();
  const apiUrl = inject(APP_CONFIG).apiUrl;
  if (session && !session.mock && req.url.startsWith(apiUrl)) {
    return next(
      req.clone({ setHeaders: { Authorization: `Bearer ${session.token}` } }),
    );
  }
  return next(req);
};
