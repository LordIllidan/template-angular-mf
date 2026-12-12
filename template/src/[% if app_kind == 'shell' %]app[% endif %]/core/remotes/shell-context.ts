// arch-exempt: spec-required -- types and an InjectionToken only; covered by app and page specs.
import { InjectionToken } from '@angular/core';
import type { RemoteDefinition } from './remotes-config';

/** Loads an exposed module of a remote. Provided by `initFederation` in main.ts. */
export type RemoteModuleLoader = (remoteName: string, exposedModule: string) => Promise<unknown>;

/** Everything main.ts resolves before Angular starts. */
export interface ShellContext {
  readonly remotes: readonly RemoteDefinition[];
  readonly loadRemoteModule: RemoteModuleLoader;
}

/** Remotes registered in remotes.json (after developer overrides). */
export const REMOTES = new InjectionToken<readonly RemoteDefinition[]>('REMOTES');
