---
name: register-remote
description: Register a new micro-frontend (remote) in the shell or change an existing registration. Use when a new mfe-* repo should appear in the portal navigation.
---

# Registering a remote in the shell

Remotes are registered at RUNTIME in `public/remotes.json` (no shell rebuild needed per environment):

```json
{
  "name": "orders",
  "remoteEntry": "http://localhost:4202/remoteEntry.json",
  "routePath": "orders",
  "label": "Zamówienia",
  "icon": "receipt_long"
}
```

1. `name` must equal the remote's `name` in its `federation.config.mjs` (`federation_name` in its
   `.copier-answers.yml`). Names are unique in the system.
2. `routePath` must match the remote's `route_path` answer; the remote's routes are mounted under it.
3. The `public/remotes.json` in this repo is the LOCAL DEV default. Environments (dev/stage/prod) get
   their own file mounted into the container (see README.md#deployment); update the env-gitops repo too.
4. The shell must never import code from a remote. Everything goes through the contract in
   `docs/contract.md` (`./routes` exposing `routes: Routes`).
5. Verify: `just check`, then run the remote locally and open
   `http://localhost:4200/?remotes=<name>@http://localhost:<port>/remoteEntry.json`.
   If the remote is down the shell must show the "Moduł … jest chwilowo niedostępny" page, not crash.
