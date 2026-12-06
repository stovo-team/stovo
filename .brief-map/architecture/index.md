# Architecture

<!-- brief:generated:start -->
## Generated facts
- Manifests: go.mod, package.json
<!-- brief:generated:end -->

## Curated constraints
- Enforce Go Clean Architecture layer boundaries via `.go-arch-lint.yml` and `backend/internal` architecture tests.
- Keep frontend UI copy synchronized across `frontend/src/config/strings/english.ts` and `russian.ts`, and style UI via `frontend/src/design-system/tokens.css` and shared popup primitives.
- Keep `repo-brief` strictly for local agent orientation; do not add `repo-brief` knowledge checks, hooks, or gates to CI.
