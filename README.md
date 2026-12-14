# Star Wars Movies & Series API (NestJS)

REST API built with **NestJS**, **PostgreSQL**, **TypeORM**, **JWT RBAC**, and **Swagger/OpenAPI** to manage a Star Wars movies & series catalog synchronized from [swapi.tech v2](https://www.swapi.tech/api/v2).

Designed around **Vertical Slice Architecture + CQRS + Mediator pattern** (`@nestjs/cqrs`).

## Live Deployment (Render + Neon)

- **API Base URL:** https://star-wars-catalog-api.onrender.com
- **Swagger Documentation:** https://star-wars-catalog-api.onrender.com/docs
- **OpenAPI JSON:** https://star-wars-catalog-api.onrender.com/docs-json
- **Health Check:** https://star-wars-catalog-api.onrender.com/health

> Hosted on Render Free Tier: the first request after inactivity may take ~50 seconds to wake the container.

---

## Architecture

Each use case lives in its own **vertical slice** (`controller` + `dto` + `command/query` + `handler` + `spec`). HTTP controllers and scheduled jobs never call business handlers or repositories directly — every action flows through the `Mediator` (`CommandBus` / `QueryBus`).

```text
src/
├── main.ts                             # Bootstrap, ValidationPipe, Swagger (/docs)
├── app.module.ts                       # Root module wiring Config, TypeORM, Schedule, Mediator
├── database/
│   ├── data-source.ts                  # TypeORM CLI DataSource
│   └── migrations/                     # PostgreSQL schema migrations
├── shared/
│   ├── config/                         # Strict env validation & PostgreSQL config (DATABASE_URL / PG_*)
│   ├── cqrs/                           # Global Mediator facade over CommandBus & QueryBus
│   ├── security/                       # JwtAuthGuard, RolesGuard, @Auth(), @Roles(), @CurrentUser()
│   └── http/                           # Health check (/health) & pagination types
└── features/
    ├── auth/
    │   ├── domain/user.entity.ts
    │   ├── infrastructure/             # JwtStrategy & idempotent AdminSeedService (.env)
    │   └── slices/
    │       ├── signup/                 # POST /auth/signup
    │       └── login/                  # POST /auth/login
    └── movies/
        ├── domain/                     # MovieEntity & MediaType ('movie' | 'series')
        ├── infrastructure/             # SwapiClient (v2 /films & /series) & SwapiSyncCron
        └── slices/
            ├── list-movies/            # GET /movies
            ├── get-movie/              # GET /movies/:id
            ├── create-movie/           # POST /movies
            ├── update-movie/           # PATCH /movies/:id
            ├── delete-movie/           # DELETE /movies/:id
            └── sync-swapi/             # POST /movies/sync
```

### SWAPI v2 Integration

The sync pipeline consumes **SWAPI v2** (`https://www.swapi.tech/api/v2`), following pagination (`next`) across both:
- **`/api/v2/films`** (stored as `type: "movie"`)
- **`/api/v2/series`** (stored as `type: "series"`)

Records are upserted idempotently using the composite unique key `(type, external_id)` so repeated manual or cron runs never create duplicates and respect optional fields on newer films/series.

---

## API Endpoints & Access Control

Interactive Swagger documentation is available at **`/docs`** (OpenAPI JSON at **`/docs-json`**) with Bearer JWT authentication enabled.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Service health check |
| `POST` | `/auth/signup` | Public | Register a new `USER` and receive a JWT |
| `POST` | `/auth/login` | Public | Authenticate (`USER` or `ADMIN`) and receive a JWT |
| `GET` | `/movies` | Public | Paginated catalog (`?type=movie\|series&search=...&page=1&limit=10`) |
| `GET` | `/movies/:id` | `USER`, `ADMIN` | Full details of a movie or series by UUID |
| `POST` | `/movies` | `ADMIN` | Create a new movie or series |
| `PATCH` | `/movies/:id` | `ADMIN` | Partially update a movie or series |
| `DELETE` | `/movies/:id` | `ADMIN` | Delete a movie or series |
| `POST` | `/movies/sync` | `ADMIN` | Trigger SWAPI v2 sync (`?scope=all\|films\|series`) |

> `ADMIN` accounts are bootstrapped idempotently at startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (public signup always creates `USER` accounts).

---

## Local Development

### Prerequisites
- Node.js 20+ and npm
- Docker & Docker Compose (for local PostgreSQL)

### 1. Configure environment variables

```bash
cp .env.example .env
```

Review `.env` (default local values work out of the box with `docker-compose.yml`, including the bootstrap admin account `admin@starwars.dev` / `AdminPassword123!`).

### 2. Start PostgreSQL

```bash
docker compose up -d
```

### 3. Install dependencies & run the API

```bash
npm install
npm run start:dev
```

Database migrations run automatically on startup when `DATABASE_SYNCHRONIZE=false` (you can also run `npm run migration:run` manually).

- API base URL: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/docs`

### Quick Verification Flow

1. Open `http://localhost:3000/docs`.
2. Call `POST /auth/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`, copy `accessToken`, and click **Authorize** in Swagger.
3. Call `POST /movies/sync` to populate Star Wars films and series from `swapi.tech/api/v2`.
4. Call `GET /movies` (public), `GET /movies?type=series`, and `GET /movies/:id`.
5. Register a regular user via `POST /auth/signup` and verify they can read `GET /movies/:id` (`200`) while admin-only routes return `403`.

---

## Testing

```bash
# Unit tests (handlers, controllers, Mediator, RolesGuard, SwapiClient, AdminSeedService)
npm test

# Unit tests with coverage
npm run test:cov

# End-to-end HTTP integration tests (Auth, RBAC, CRUD, SWAPI sync, Swagger)
npm run test:e2e

# Linter & production build
npm run lint
npm run build
```

---

## Deploy on Render + Neon (Free Tier)

This repository includes a production multi-stage `Dockerfile` and a `render.yaml` blueprint:

1. Create a free PostgreSQL database on [Neon](https://neon.tech) and copy its pooled connection string (`DATABASE_URL`).
2. Deploy via Render Blueprint using [Deploy to Render](https://render.com/deploy?repo=https://github.com/Arggon/star-wars-catalog-api), or create a new **Web Service (Docker)** on [Render](https://render.com) connected to `https://github.com/Arggon/star-wars-catalog-api`.
3. Set the required environment variables:
   - `DATABASE_URL`: your Neon Postgres connection string (SSL is enabled automatically when `sslmode=require` is present or `DATABASE_SSL=true`)
   - `DATABASE_SSL=true`
   - `DATABASE_SYNCHRONIZE=false`
   - `JWT_SECRET`: strong random string (min 16 chars, auto-generated by `render.yaml`)
   - `ADMIN_EMAIL` & `ADMIN_PASSWORD`: credentials for the bootstrap admin
   - `SWAPI_SYNC_ON_STARTUP=true` (auto-syncs SWAPI v2 films & series on first boot)
4. Once deployed, Swagger docs are live at `https://<your-service>.onrender.com/docs`.
