# Shell <-> remote contract

This contract is shared by the shell and every remote. It is identical in all repos generated from the
`angular-mf` template; change it only through the template (and a system-level ADR).

## 1. Registration (shell, runtime)

`public/remotes.json` in the shell (one file per environment):

| field | type | meaning |
|---|---|---|
| `name` | string | Federation name of the remote (`name` in its `federation.config.mjs`). Unique. |
| `remoteEntry` | URL | Where the remote's `remoteEntry.json` is served. |
| `routePath` | string | Path segment under which the shell mounts the remote. |
| `label` | string | Navigation label (Polish). |
| `icon` | string? | Material Symbols icon name. |

Developer override (no redeploy): `?remotes=<name>@<url>[,<name>@<url>]`, reset with `?remotes=reset`.
Only `localhost` / `127.0.0.1` / `[::1]` URLs are accepted: an override runs code in the shell origin, so
an arbitrary URL would be a persistent XSS via a crafted link (see `isAllowedOverrideUrl`).

## 2. Exposed module (remote)

`federation.config.mjs` exposes exactly `./routes` -> `src/app/remote-entry/remote.routes.ts`, which
exports `routes: Routes`:

- has an empty-path (`''`) default route,
- uses relative paths only (never assumes `routePath`),
- provides feature services via route `providers` (the shell's root injector is used when composed).

Verified by `src/app/remote-entry/remote.routes.spec.ts` (remote) and `core/remotes/remote-routes.spec.ts`
(shell). If loading fails or the module violates the contract, the shell shows a fallback page and keeps
working.

## 3. Shared dependencies

Singleton, strict version: `@angular/*`, `@angular/material`, `@angular/cdk`, `rxjs`, `tslib` and
everything else in `dependencies`. Shell and remotes must be on the same Angular minor.
`just check-shared <remoteEntry.json URL>` compares a build with a deployed counterpart.
Upgrade order: shell first (it accepts `~x.y.0`), then remotes.

## 4. Versioning

| change | kind |
|---|---|
| new child route in a remote | compatible |
| renamed/removed `./routes`, renamed `routes` export, changed `name` | **breaking** |
| new optional field in `remotes.json` | compatible (shell first) |
| Angular minor upgrade | coordinated (shell first, then all remotes) |
| Angular major upgrade | **breaking**, system-wide plan |

Breaking changes follow expand/contract: support old and new at the same time, migrate all repos, then
remove the old form.

## 5. Authentication and API calls

- Authentication is a BFF session: the gateway/BFF runs OIDC and keeps tokens; the browser only has an
  HttpOnly session cookie. The SPA never stores tokens (Opengrep rule `token-in-web-storage`).
- The shell guards every route (`core/auth/auth-guard.ts`) using `GET /bff/user`; 401 redirects to
  `/bff/login?returnUrl=...`. Logout: `/bff/logout`.
- Remotes call APIs with same-origin paths (`/api/<service-resource>`) through the shell's HttpClient;
  the shell's `bffInterceptor` adds `X-CSRF: 1` and handles expired sessions. Remotes do not implement auth.
- Locally (`just dev`, e2e) `scripts/dev-api-mock.mjs` stands in for the gateway (see `proxy.conf.mjs`);
  set `API_URL` to use a real gateway.

## 6. Content-Security-Policy

The shell image sends a strict CSP (`nginx.conf.template`). Each environment sets `CSP_REMOTE_ORIGINS`
to the space-separated origins of all registered remotes; a remote on an origin missing there is blocked
by the browser. ZAP rule 10038 fails when the header is missing.
