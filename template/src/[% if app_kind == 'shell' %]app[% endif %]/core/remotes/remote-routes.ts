import type { Route, Routes } from '@angular/router';
import type { RemoteDefinition } from './remotes-config';
import type { RemoteModuleLoader } from './shell-context';
import { RemoteUnavailablePage } from './remote-unavailable-page';

/**
 * Contract between shell and remotes (docs/contract.md):
 * every remote exposes './routes' with a named export `routes: Routes`.
 */
export const REMOTE_ROUTES_EXPOSE = './routes';

function isRoutesModule(value: unknown): value is { routes: Routes } {
  return (
    typeof value === 'object' && value !== null && 'routes' in value && Array.isArray(value.routes)
  );
}

function unavailableRoutes(remote: RemoteDefinition): Routes {
  return [{ path: '**', component: RemoteUnavailablePage, data: { remote } }];
}

/** Loads a remote's routes; never throws, so one broken remote cannot take the shell down. */
export async function loadRemoteRoutes(
  remote: RemoteDefinition,
  load: RemoteModuleLoader,
): Promise<Routes> {
  try {
    const module = await load(remote.name, REMOTE_ROUTES_EXPOSE);
    if (isRoutesModule(module)) {
      return module.routes;
    }
    console.error(
      `[shell] remote "${remote.name}" violates the contract: ` +
        `'${REMOTE_ROUTES_EXPOSE}' must export \`routes: Routes\``,
    );
  } catch (error: unknown) {
    console.error(`[shell] remote "${remote.name}" failed to load`, error);
  }
  return unavailableRoutes(remote);
}

export function remoteRoutes(
  remotes: readonly RemoteDefinition[],
  load: RemoteModuleLoader,
): Route[] {
  return remotes.map((remote) => ({
    path: remote.routePath,
    title: remote.label,
    loadChildren: () => loadRemoteRoutes(remote, load),
  }));
}
