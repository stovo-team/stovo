# Lobby

Short orientation map for agents. Prefer this over dumping the whole index.

## Start here
- `main` in `backend/cmd/database-url/main.go`
- `main` in `backend/cmd/intelligence-source-ops/main.go`
- `main` in `backend/cmd/loadtest/main.go`
- `main` in `backend/cmd/oci-secret-adapter/main.go`
- `main` in `backend/cmd/orchestrator/main.go`

## High fan-out files (likely hubs)
- (no src/crates hubs)

## Frequently imported names
- ../../../api/chats ×82
- ../i18n/LanguageContext ×67
- ../../../i18n/LanguageContext ×61
- ../test/cssSource ×56
- ../shared/types ×44
- ../api/client ×42

## How to search next
1. Grep for the exact symbol or config key.
2. Open one hub file from above before broad exploration.
3. Skim Decisions / Recent failures before repeating a known mistake.
