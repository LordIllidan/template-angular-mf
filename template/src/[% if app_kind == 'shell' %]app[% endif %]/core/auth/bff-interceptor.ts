import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Auth, BFF } from './auth';

/**
 * For same-origin calls (/api, /bff) of the shell AND of composed remotes:
 * - adds `X-CSRF: 1`, which the BFF requires on API calls (cookie sessions need CSRF protection);
 * - on 401 (session expired) sends the user to the login page.
 * Absolute URLs (other origins) are left untouched: the session cookie must never leave the origin.
 */
export const bffInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/')) {
    return next(request);
  }
  const auth = inject(Auth);
  return next(request.clone({ setHeaders: { 'X-CSRF': '1' } })).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && request.url !== BFF.user) {
        auth.login();
      }
      return throwError(() => error);
    }),
  );
};
