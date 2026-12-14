# Star Wars movies and series API

This NestJS REST API manages a Star Wars movies and series catalog stored in PostgreSQL via TypeORM, secured with JWT RBAC, documented with Swagger/OpenAPI, and synchronized from [swapi.tech v2](https://www.swapi.tech/api/v2).

The codebase organizes each endpoint as a vertical slice wired through CQRS and a Mediator (`@nestjs/cqrs`).

## Live deployment

- API base URL: https://star-wars-catalog-api.onrender.com
- Swagger documentation: https://star-wars-catalog-api.onrender.com/docs
- OpenAPI JSON: https://star-wars-catalog-api.onrender.com/docs-json
- Health check: https://star-wars-catalog-api.onrender.com/health

Render hosts this service on its free tier, so the first request after inactivity may take about 50 seconds to wake the container.

## Architecture

Each use case lives in its own vertical slice with a controller, DTO, command or query, handler, and unit test. HTTP controllers and scheduled jobs dispatch every action through the `Mediator` over `CommandBus` and `QueryBus` instead of calling handlers or repositories directly.

```text
src/
├── main.ts                             # HTTP server bootstrap
├── app.setup.ts                        # Global ValidationPipe and Swagger (/docs)
├── app.module.ts                       # Root module for Config, TypeORM, Schedule, Mediator
├── database/
│   ├── data-source.ts                  # TypeORM CLI DataSource
│   └── migrations/                     # PostgreSQL schema migrations
├── shared/
│   ├── config/                         # Env validation and PostgreSQL config
│   ├── cqrs/                           # Global Mediator facade over CommandBus and QueryBus
│   ├── security/                       # JwtAuthGuard, RolesGuard, @Auth(), @Roles()
│   └── http/                           # Health check (/health) and pagination metadata DTO
└── features/
    ├── auth/
    │   ├── domain/user.entity.ts
    │   ├── infrastructure/             # JwtStrategy and idempotent AdminSeedService
    │   └── slices/
    │       ├── signup/                 # POST /auth/signup
    │       └── login/                  # POST /auth/login
    └── movies/
        ├── domain/                     # MovieEntity and MediaType ('movie' | 'series')
        ├── infrastructure/             # SwapiClient (v2 /films and /series) and SwapiSyncCron
        └── slices/
            ├── movie-response.dto.ts   # MovieResponseDto and MovieListItemDto
            ├── movie-response.mapper.ts
            ├── list-movies/            # GET /movies
            ├── get-movie/              # GET /movies/:id
            ├── create-movie/           # POST /movies
            ├── update-movie/           # PATCH /movies/:id
            ├── delete-movie/           # DELETE /movies/:id
            └── sync-swapi/             # POST /movies/sync
```

### SWAPI v2 integration

The sync pipeline fetches paginated results from `https://www.swapi.tech/api/v2` via its `next` links across two resources:

- `/api/v2/films` stored as `type: "movie"`
- `/api/v2/series` stored as `type: "series"`

The handler upserts records on the composite unique key `(type, external_id)`. Repeated manual or cron syncs update existing entries without creating duplicates.

## API endpoints and access control

Swagger UI runs at `/docs` and exposes the OpenAPI JSON schema at `/docs-json` with Bearer JWT authentication enabled.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Service health check |
| `POST` | `/auth/signup` | Public | Register a `USER` and receive a JWT |
| `POST` | `/auth/login` | Public | Authenticate as `USER` or `ADMIN` and receive a JWT |
| `GET` | `/movies` | Public | Paginated summary list (`?type=movie\|series&search=...&page=1&limit=10`), omits `openingCrawl` and `null` fields |
| `GET` | `/movies/:id` | `USER`, `ADMIN` | Full details by UUID including `openingCrawl` when present, omits `null` fields |
| `POST` | `/movies` | `ADMIN` | Create a movie or series |
| `PATCH` | `/movies/:id` | `ADMIN` | Partially update a movie or series |
| `DELETE` | `/movies/:id` | `ADMIN` | Delete a movie or series |
| `POST` | `/movies/sync` | `ADMIN` | Trigger SWAPI v2 sync (`?scope=all\|films\|series`) |

`AdminSeedService` bootstraps an `ADMIN` account at startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Public signup always creates `USER` accounts.

## Local development

### Prerequisites

- Node.js 20 or newer and npm
- Docker and Docker Compose for local PostgreSQL

### 1. Configure environment variables

```bash
cp .env.example .env
```

The default values in `.env.example` match `docker-compose.yml`, including the bootstrap admin account `admin@starwars.dev` with password `AdminPassword123!`.

### 2. Start PostgreSQL

```bash
docker compose up -d
```

### 3. Install dependencies and run the API

```bash
npm install
npm run start:dev
```

TypeORM runs pending migrations automatically on startup when `DATABASE_SYNCHRONIZE=false`. You can also run `npm run migration:run` manually.

- API base URL: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/docs`

### Quick verification flow

1. Open `http://localhost:3000/docs`.
2. Call `POST /auth/login` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`, copy `accessToken`, and authorize in Swagger.
3. Call `POST /movies/sync` to populate Star Wars films and series from `swapi.tech/api/v2`.
4. Call `GET /movies`, `GET /movies?type=series`, and `GET /movies/:id`.
5. Register a regular user with `POST /auth/signup`, verify `GET /movies/:id` returns `200`, and verify admin routes return `403`.

## Testing

```bash
npm test
npm run test:cov
npm run test:e2e
npm run lint
npm run build
```

## Deploy on Render and Neon

This repository includes a multi-stage `Dockerfile` and a `render.yaml` blueprint.

1. Create a free PostgreSQL database on [Neon](https://neon.tech) and copy its pooled connection string as `DATABASE_URL`.
2. Deploy with [Deploy to Render](https://render.com/deploy?repo=https://github.com/Arggon/star-wars-catalog-api), or create a Docker Web Service on [Render](https://render.com) connected to `https://github.com/Arggon/star-wars-catalog-api`.
3. Set these environment variables:
   - `DATABASE_URL` set to your Neon Postgres connection string. SSL turns on automatically when `sslmode=require` is present or `DATABASE_SSL=true`.
   - `DATABASE_SSL=true`
   - `DATABASE_SYNCHRONIZE=false`
   - `JWT_SECRET` set to a random string of at least 16 characters, or let `render.yaml` generate it.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the bootstrap admin account.
   - `SWAPI_SYNC_ON_STARTUP=true` to sync SWAPI v2 films and series on first boot.
4. Once deployed, open Swagger UI at `https://<your-service>.onrender.com/docs`.
