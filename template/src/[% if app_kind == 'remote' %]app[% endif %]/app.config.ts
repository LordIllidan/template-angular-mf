import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { standaloneRoutes } from './app.routes';

/**
 * Providers for STANDALONE mode only. When composed, the shell's root providers are used,
 * so everything a feature needs must be provided by the feature's routes (see remote.routes.ts).
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideRouter(standaloneRoutes, withComponentInputBinding()),
  ],
};
