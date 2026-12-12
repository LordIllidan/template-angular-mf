// Runtime registry of remotes (micro-frontends) composed by the shell.
//
// IMPORTANT: this module is imported by main.ts BEFORE federation is initialised.
// It must stay framework-free: no imports from @angular/*, rxjs or other shared packages.

export interface RemoteDefinition {
  /** Federation name of the remote (its `name` in federation.config.mjs). */
  readonly name: string;
  /** URL of the remote's remoteEntry.json. */
  readonly remoteEntry: string;
  /** Path under which the shell mounts the remote's routes (no leading slash). */
  readonly routePath: string;
  /** Label shown in navigation. */
  readonly label: string;
  /** Material Symbols icon name. */
  readonly icon?: string;
}

const REMOTES_CONFIG_URL = 'remotes.json';
export const OVERRIDES_STORAGE_KEY = 'mf.remote-overrides';
/** `?remotes=orders@http://localhost:4201/remoteEntry.json,claims@...` or `?remotes=reset`. */
const OVERRIDE_QUERY_PARAM = 'remotes';

export type RemoteOverrides = Readonly<Record<string, string>>;

export interface LoadRemotesConfigDeps {
  readonly fetchFn: (url: string) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;
  readonly search: string;
  readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(entry: Record<string, unknown>, key: string, index: number): string {
  const value = entry[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`remotes.json[${String(index)}].${key} must be a non-empty string`);
  }
  return value;
}

/** Validates the untrusted remotes.json payload (parse at the boundary). */
export function parseRemotes(json: unknown): RemoteDefinition[] {
  if (!Array.isArray(json)) {
    throw new Error('remotes.json must contain a JSON array');
  }
  const remotes = json.map((entry: unknown, index): RemoteDefinition => {
    if (!isRecord(entry)) {
      throw new Error(`remotes.json[${String(index)}] must be an object`);
    }
    const icon = entry['icon'];
    return {
      name: requireString(entry, 'name', index),
      remoteEntry: requireString(entry, 'remoteEntry', index),
      routePath: requireString(entry, 'routePath', index).replace(/^\/+/, ''),
      label: requireString(entry, 'label', index),
      ...(typeof icon === 'string' ? { icon } : {}),
    };
  });
  const names = new Set<string>();
  for (const remote of remotes) {
    if (names.has(remote.name)) {
      throw new Error(`remotes.json: duplicate remote name "${remote.name}"`);
    }
    names.add(remote.name);
  }
  return remotes;
}

/** Parses `name@url,name@url` or `reset`. Returns null when the parameter is absent. */
export function parseOverrideParam(search: string): RemoteOverrides | 'reset' | null {
  const raw = new URLSearchParams(search).get(OVERRIDE_QUERY_PARAM);
  if (raw === null) {
    return null;
  }
  if (raw === 'reset') {
    return 'reset';
  }
  const overrides: Record<string, string> = {};
  for (const pair of raw.split(',')) {
    const at = pair.indexOf('@');
    if (at > 0 && at < pair.length - 1) {
      overrides[pair.slice(0, at)] = pair.slice(at + 1);
    }
  }
  return overrides;
}

function readStoredOverrides(storage: LoadRemotesConfigDeps['storage']): RemoteOverrides {
  const raw = storage.getItem(OVERRIDES_STORAGE_KEY);
  if (raw === null) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  } catch {
    return {};
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * SECURITY: an override loads and runs JavaScript from the given URL inside the shell's origin.
 * Allowing any URL would turn a link like `?remotes=x@https://evil/remoteEntry.json` into a
 * persistent XSS (the override is stored in localStorage). Only the developer's own machine is
 * allowed, which is all the "run one remote locally" workflow needs.
 */
export function isAllowedOverrideUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return (protocol === 'http:' || protocol === 'https:') && LOCAL_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

function onlyAllowed(overrides: RemoteOverrides): RemoteOverrides {
  return Object.fromEntries(
    Object.entries(overrides).filter(([name, url]) => {
      const allowed = isAllowedOverrideUrl(url);
      if (!allowed) {
        console.warn(`[shell] ignored remote override "${name}": only localhost URLs are allowed`);
      }
      return allowed;
    }),
  );
}

/** Replaces remoteEntry URLs; overrides for unknown names are ignored (no new routes appear). */
export function applyOverrides(
  remotes: readonly RemoteDefinition[],
  overrides: RemoteOverrides,
): RemoteDefinition[] {
  return remotes.map((remote) => {
    const url = overrides[remote.name];
    return url === undefined ? remote : { ...remote, remoteEntry: url };
  });
}

export function toFederationManifest(remotes: readonly RemoteDefinition[]): Record<string, string> {
  return Object.fromEntries(remotes.map((r) => [r.name, r.remoteEntry]));
}

/**
 * Loads remotes.json and applies developer overrides (query param, persisted in localStorage).
 * Overrides let you run ONE remote locally against all others deployed on dev/stage.
 * Only localhost override URLs are accepted (see isAllowedOverrideUrl).
 */
export async function loadRemotesConfig(deps: LoadRemotesConfigDeps): Promise<RemoteDefinition[]> {
  const response = await deps.fetchFn(REMOTES_CONFIG_URL);
  if (!response.ok) {
    throw new Error(`Cannot load ${REMOTES_CONFIG_URL}: HTTP ${String(response.status)}`);
  }
  const remotes = parseRemotes(await response.json());

  const fromQuery = parseOverrideParam(deps.search);
  if (fromQuery === 'reset') {
    deps.storage.removeItem(OVERRIDES_STORAGE_KEY);
    return remotes;
  }
  const overrides = onlyAllowed({ ...readStoredOverrides(deps.storage), ...(fromQuery ?? {}) });
  if (fromQuery !== null) {
    deps.storage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  }
  return applyOverrides(remotes, overrides);
}
