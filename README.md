# template-angular-mf

Copier template: Angular 22 + Native Federation shell/remote, built for AI-agent-driven development (deterministic quality gates,
architecture tests, agent guide). Part of [agentic-templates](https://github.com/LordIllidan/agentic-templates).

```sh
copier copy --trust gh:LordIllidan/template-angular-mf ./my-repo
copier update --trust          # inside a generated repo
```

Questions: `app_kind` (`shell` | `remote`) and, for a remote, `remote_preset`:

- `example`: one CRUD feature against the `dotnet-api` / `java-api` example endpoints;
- `knowledge-base`: UI of the `knowledge-base` template (search with grounded answers, graph explorer, curation
  queue), API base path `kb_api_base` (default `/api`).

```sh
copier copy --trust --data app_kind=remote --data remote_preset=knowledge-base gh:LordIllidan/template-angular-mf ./mfe-kb
```

The template is verified by rendering it and running the generated repo's `just check`
(`scripts/test-*-template.sh` in agentic-templates).
