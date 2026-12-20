# Project Setup Log

Conversational AI Chat App. Follows `Conversational AI Chat App - Complete Project Document` (phases in section 10).

## Layout

```
chat-app/
├── Backend/              Spring Boot API (Maven, Java 25)
├── frontend/             React + Vite (JavaScript)
├── docker-compose.yml    PostgreSQL 18
├── .env                  local secrets (git-ignored)
├── .env.example          template for .env
└── project_setup.md      this file
```

## Prerequisites (Phase 0)

| Tool | Version found |
|---|---|
| JDK | 25 |
| Node | 24 LTS |
| Docker | 29.x (Docker Desktop must be running) |

- Git repository initialised at the repo root.
- Root `.gitignore`: `.env`, `target/`, `node_modules/`, `dist/`, `.idea/`.

## Phase 1: Database

- `docker-compose.yml` runs `postgres:18`, container `chatapp-db`, port 5432, named volume `chatapp-pgdata`.
- Credentials come from `.env` (`DB_NAME`, `DB_USER`, `DB_PASSWORD`); `DB_PASSWORD` is required.

```powershell
docker compose up -d db
```

Check: both tables and both indexes exist (Flyway creates them on first backend start).

## Phase 2: Backend skeleton

- Generated with Spring Initializr. Spring Boot **4.1.2** (the doc says 3.x; kept 4.x).
- Dependencies: Web MVC, Data JPA, Validation, Actuator, Flyway (+ PostgreSQL module), PostgreSQL driver, Lombok, Testcontainers.
- Added `com.anthropic:anthropic-java:3.12.0`.
- `src/main/resources/application.yml` (replaced `application.properties`): datasource from env vars, `ddl-auto: validate`, `open-in-view: false`, virtual threads on, Anthropic model `claude-sonnet-5-5`, chat limits (8000 chars, 24000 token budget), CORS origin `http://localhost:5173`.
- `db/migration/V1__init.sql`: `chat_sessions`, `chat_messages`, and the two indexes (section 8).
- Package `com.chatapp.backend.session`: `ChatSession`, `ChatMessage`, `ChatSessionRepository`, `ChatMessageRepository`.

Status: compiles (`./mvnw -DskipTests compile`). Not yet run against a live database.

## Environment variables (`.env`)

```
DB_NAME=chatapp
DB_USER=chatapp
DB_PASSWORD=<your password>
DB_URL=jdbc:postgresql://localhost:5432/chatapp
ANTHROPIC_API_KEY=<your key>
```

Never commit `.env`.

## Frontend skeleton (Phase 5 groundwork, built early; running on mock data)

- Vite + React (JavaScript, `.jsx`), Tailwind v4 (`@tailwindcss/vite`), React Router, TanStack Query, react-markdown, Vitest + Testing Library.
- `vite.config.js`: Tailwind plugin, `/api` proxy to `http://localhost:8080`, Vitest (jsdom, `src/test/setup.js`).
- `npm run dev` (http://localhost:5173), `npm run build`, `npm run lint`, `npm test`.
- Routes: `/` (NewChatPage), `/chat/:sessionId` (ChatPage); unknown paths redirect to `/`.
- Built: `AppLayout` (sidebar, mobile drawer), `Sidebar`, `Composer`, `MessageList`, `MessageBubble`, `EmptyState`, both pages.
- Empty stubs: `api/*`, `hooks/*`, `CodeBlock`, `ErrorBanner`, `ConfirmDialog`, `Skeletons`.
- Data comes from `src/lib/mockData.js` until the backend API exists.

## Progress vs plan

| Phase | Status |
|---|---|
| 0 Prerequisites | Done |
| 1 Database | Files written; needs Docker running to verify |
| 2 Backend skeleton | Written and compiling; needs DB to verify Flyway and `validate` |
| 3 Identity and session CRUD | Next |
| 4 Claude streaming | Pending |
| 5 Frontend wiring | Code written; tests/lint/build not yet run (low memory) |
| 6-9 | Pending |

## Next steps

1. Start Docker Desktop, create `.env`, run `docker compose up -d db`.
2. Start the backend; confirm Flyway applies V1 and `validate` passes.
3. Phase 3: `UserIdentityFilter`, `SessionService`, `SessionController`, `GlobalExceptionHandler`, Testcontainers tests (including foreign-owner 404).

## Detailed phase checklist

Legend: `[x]` done, `[ ]` not done.

### Phase 0: Prerequisites
- [x] Install JDK 25, Node 24 and Docker.
- [x] Set up git and .gitignore.
- [x] Create `.env` with a real `sk-ant-` key.
- [ ] Create `.env.example` with placeholders (missing; listed in the layout above).
- [x] Check that `project_setup.md` has no secrets in it before committing (checked: clean).

### Phase 1: Database
- [x] Start Docker Desktop and wait until it's running.
- [x] Run `docker compose up -d db`.
- [x] Confirm the container `chatapp-db` is up. Note: it is mapped to host port **5433**, not 5432. Check that `DB_URL` in `.env` matches.

### Phase 2: Backend skeleton
- [ ] Run `cd Backend` and `.\mvnw spring-boot:run`.
- [ ] Check the log: Flyway applies V1__init, Hibernate validate passes, and the app starts.
- [ ] Confirm the two tables and two indexes exist in Postgres.
- [ ] Check that `GET /actuator/health` returns UP.

### Phase 3: Identity and session CRUD
- [x] Write `UserIdentityFilter`, which sets the owner_id for each request.
- [x] Write `SessionService` with create, list, rename, delete and get messages.
- [x] Write `SessionController`: list sessions (newest first), create, rename (PATCH), delete, return messages.
- [x] Write DTOs and validation (max 8000 characters).
- [x] Write `GlobalExceptionHandler` for 400, 404 and 500.
- [x] Add the CORS config using `app.cors-origin`, and `@ConfigurationProperties` classes for `anthropic.*` and `chat.*`.
- [x] Write Testcontainers tests (`SessionApiTests`), including "another owner's session returns 404". Written; test run not yet confirmed.

### Phase 4: Claude streaming
- [x] Create the `AnthropicClient` bean (`AnthropicConfig`), and fail clearly if the key is missing.
- [x] Load history and trim it to `context-token-budget` (`ContextWindow`, estimate about 4 chars per token).
- [x] Call the Messages API with streaming (`AnthropicClaudeStreamer`, behind the `ClaudeStreamer` interface).
- [x] Add the SSE endpoint `POST /api/sessions/{id}/messages` (`ChatController`). Events: `start`, `token`, `title`, `done`, `error`.
- [x] Save the user message first. After the reply, save the assistant message with its status and token counts, and bump `updated_at`.
- [x] Handle stop or disconnect (save as STOPPED) and API errors or rate limits (save as ERROR and send an SSE error event).
- [x] Generate a title from the first message (truncated first message, no extra API call).
- [x] Write tests with a mocked Anthropic client (`ChatStreamTests`, `ContextWindowTests`). 17/17 backend tests pass.
- [ ] Try it once against the real API (needs a valid `ANTHROPIC_API_KEY`).

Test setup note: surefire runs with `-Duser.timezone=UTC` because Postgres 18 rejects `Asia/Calcutta`.

### Phase 5: Frontend wiring
- [x] Write `api/client.js` (fetch wrapper, anonymous `X-Owner-Id` UUID in localStorage, `ApiError`) and `api/sessions.js`.
- [x] Write the `useSessions` (plus create/rename/delete mutations) and `useMessages` hooks with TanStack Query.
- [x] Replace mockData in `Sidebar.jsx` and `ChatPage.jsx`, and delete `lib/mockData.js`.
- [x] Build Skeletons, ErrorBanner and ConfirmDialog, and add rename (inline) and delete (with confirmation) in the sidebar.
- [x] Write `api/stream.js`, which parses SSE through fetch and a reader (`createSseParser` handles split chunks, CRLF, comments).
- [x] Write the `useChatStream` hook with send, stop (AbortController), error state and optimistic pending messages.
- [x] Show streamed tokens in MessageList and MessageBubble (typing dots, caret), with a stop button in Composer.
- [x] Write the `useAutoScroll` hook (stays pinned to the bottom unless the user scrolls up; "Latest" button).
- [x] Build CodeBlock with markdown rendering, a language label and a copy button.
- [x] Handle the new-chat flow: create a session, navigate to `/chat/:id` with the first message in router state, and ChatPage sends it.
- [x] Write the `stream.test.js` and `Composer.test.jsx` tests.
- [ ] Run `npm test`, `npm run lint` and `npm run build`. Not run yet: the machine ran out of memory (all Node processes crashed on start).
- [ ] Do a manual end-to-end check with the backend running.

Notes: `ChatPage` is keyed by `sessionId`, so switching chats resets the stream state and aborts any running stream. After Stop, the hook waits about 400 ms before refetching, because the backend saves the STOPPED reply only when its next write fails.

### Phases 6-9
The original project document isn't available here; these usually cover final polish and docs.
- [ ] 39. Handle empty states and long messages, and check mobile layout.
- [ ] 40. Add a README section on how to run the project.
- [ ] 41. Optionally add Dockerfiles and put them in the compose file.

## Deployment (Render) and CI

- `.github/workflows/ci.yml`: backend `mvnw verify` (Testcontainers), frontend lint + vitest + build, backend Docker build check.
- `render.yaml` (Blueprint): Postgres, backend (Docker, `Backend/`), frontend static site (`frontend/`). `autoDeployTrigger: checksPass` makes Render deploy only after CI passes on `master`.
- First deploy: Render dashboard > New > Blueprint > pick this repo. Then set the `sync: false` vars:
  - backend: `GROQ_API_KEY`, `CORS_ORIGIN` (frontend URL, no trailing slash)
  - frontend: `VITE_API_URL` (backend URL). It is baked in at build time, so redeploy the frontend after changing it.
- Backend reads `DB_URL`, or builds it from `DB_HOST`/`DB_PORT`/`DB_NAME`; `PORT` is honored.
