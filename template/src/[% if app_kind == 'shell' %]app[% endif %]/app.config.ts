import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { buildRoutes } from './app.routes';
import { bffInterceptor } from './core/auth/bff-interceptor';
import { REMOTES, type ShellContext } from './core/remotes/shell-context';

export function appConfig(context: ShellContext): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideHttpClient(withInterceptors([bffInterceptor])),
      provideRouter(buildRoutes(context), withComponentInputBinding()),
      { provide: REMOTES, useValue: context.remotes },
    ],
  };
}
