# Chat App AI

A conversational AI chat app. Replies stream token by token, and chat history is saved per browser.

| Layer | Stack |
|---|---|
| Frontend | React 19, Vite, Tailwind v4, TanStack Query, react-markdown, Vitest |
| Backend | Spring Boot 4.1 (Java 25), Spring Data JPA, Flyway, virtual threads |
| Database | PostgreSQL 18 |
| LLM | Groq (OpenAI-compatible API), model set in `application.yml` |
| Hosting | Render (Docker web service, static site, managed Postgres) |
| CI/CD | GitHub Actions, then Render auto-deploy |

## Repository layout

```
chat-app/
├── Backend/                    Spring Boot API (Maven)
│   ├── Dockerfile              multi-stage build, non-root runtime
│   └── src/main/resources/application.yml
├── frontend/                   React + Vite app
├── .github/workflows/ci.yml    CI pipeline
├── render.yaml                 Render Blueprint (infrastructure as code)
├── docker-compose.yml          local PostgreSQL
└── project_setup.md            phase-by-phase build log
```

## API

All endpoints are under `/api` and require an `X-Owner-Id` header (a UUID the browser generates and keeps, so each visitor only sees their own chats).

| Method | Path | Purpose |
|---|---|---|
| GET / POST | `/api/sessions` | list or create chats |
| PATCH / DELETE | `/api/sessions/{id}` | rename or delete a chat |
| GET | `/api/sessions/{id}/messages` | message history |
| POST | `/api/sessions/{id}/messages` | send a message, reply streams back as Server-Sent Events |

Stream events: `start`, `token`, `title`, `done`, `error`.
Health check: `GET /actuator/health`.

## Run locally

Prerequisites: JDK 25, Node 24, Docker Desktop.

1. Create a `.env` file in the repo root (it is git-ignored):

   ```
   DB_NAME=chatapp
   DB_USER=chatapp
   DB_PASSWORD=<choose a password>
   DB_URL=jdbc:postgresql://localhost:5433/chatapp
   GROQ_API_KEY=<your key from console.groq.com>
   ```

   `docker-compose.yml` publishes Postgres on host port **5433**, so use 5433 in `DB_URL`.

2. Start the three parts, each in its own terminal:

   ```powershell
   docker compose up -d db          # database
   cd Backend;  ./mvnw spring-boot:run   # API on :8080 (Flyway creates the tables)
   cd frontend; npm install; npm run dev # UI on :5173, proxies /api to :8080
   ```

3. Open http://localhost:5173.

### Tests

```powershell
cd Backend;  ./mvnw verify          # needs Docker (Testcontainers starts Postgres)
cd frontend; npm run lint; npx vitest run; npm run build
```

## Configuration

Backend environment variables:

| Variable | Default | Notes |
|---|---|---|
| `DB_URL` | built from the three below | full JDBC URL, wins if set |
| `DB_HOST` / `DB_PORT` / `DB_NAME` | `localhost` / `5432` / `chatapp` | used when `DB_URL` is unset (Render) |
| `DB_USER` / `DB_PASSWORD` | none | required |
| `GROQ_API_KEY` | none | required for replies |
| `CORS_ORIGIN` | `http://localhost:5173` | exact frontend origin, no trailing slash |
| `PORT` | `8080` | Render sets this |

Frontend build variable:

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_URL` | empty | backend origin in production. Empty in dev, where Vite proxies `/api`. Baked in at build time. |

## CI/CD

**CI** ([ci.yml](.github/workflows/ci.yml)) runs on pushes to `master` and on pull requests:

- `backend`: `mvnw verify` on Java 25, including the Testcontainers tests.
- `frontend`: `npm ci`, lint, vitest, production build.
- `docker`: confirms the backend image builds.

**CD** is Render, driven by [render.yaml](render.yaml). Both services use `autoDeployTrigger: checksPass`, so a push to `master` deploys only after CI is green.

| Resource | Type | Source |
|---|---|---|
| `chatapp-db` | PostgreSQL | managed by Render |
| `chatapp-backend` | Docker web service | `Backend/` |
| `chatapp-frontend` | static site | `frontend/`, publishes `dist/` |

### First-time deploy

1. Push the repo to GitHub and let CI pass.
2. In Render: **New, then Blueprint**, pick the repo, and choose your project and environment.
3. Enter the three secrets when prompted (placeholders are fine for the URLs):
   - backend `GROQ_API_KEY`
   - backend `CORS_ORIGIN`
   - frontend `VITE_API_URL`
4. After the services exist, copy their real URLs from the Render dashboard. Render adds a random suffix to the default names when they are taken, so the real URLs are often not the obvious ones.
   - Set the backend's `CORS_ORIGIN` to the **frontend** URL.
   - Set the frontend's `VITE_API_URL` to the **backend** URL.
   - Redeploy the frontend with **Clear build cache & deploy**, because the URL is baked in at build time.
5. Verify:
   - `<backend-url>/actuator/health` returns `{"status":"UP"}`
   - the frontend loads, and a chat message streams a reply

### Free-tier behavior

The free backend sleeps after about 15 minutes idle, so the first request takes 30 to 60 seconds. The free Postgres instance expires after 30 days. For real use, change `plan` in `render.yaml` to a paid plan for both.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "Cannot reach the server" in the UI | `VITE_API_URL` is wrong or the frontend wasn't rebuilt after changing it. Check the failing URL in the browser's Network tab. |
| CORS error, or `403` on a preflight | `CORS_ORIGIN` doesn't exactly match the frontend origin. |
| First request hangs | Free backend is waking up. Wait a minute. |
| CI `npm ci` fails with "Missing ... from lock file" | The lockfile was generated on Windows and lacks optional Tailwind WASM packages. Delete `frontend/package-lock.json` and run `npm install` to regenerate it. |
| Backend fails to start on Render | Read the service's **Logs** tab. Usual causes are a missing `GROQ_API_KEY` or database variables. |

## Security notes

- Never commit `.env`. Set secrets in the Render dashboard (`sync: false` in `render.yaml` keeps them out of git).
- If an API key is ever pasted into a screenshot, chat or commit, revoke it and create a new one.
