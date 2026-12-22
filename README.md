# Cultureverse

**Everything connects.** Cultureverse is an experimental cultural discovery
platform for finding meaningful paths between cinema, sound, creators, moods,
places, and eras.

## Architecture

```text
apps/
  web/        Next.js 16 (App Router, Tailwind v4, React Flow Rabbit Hole)
  api/        NestJS 11 REST API (search, entity detail, graph CTE, Afterhours,
              Archive, Capsules, auth/library/trails, Cultural DNA, ingestion)
  worker/     BullMQ background worker (TMDB, MusicBrainz ~1 req/s, cached
              Wikidata enrichment, deterministic graph inference)
packages/
  config/     Shared TypeScript bases
  types/      Canonical domain, graph, and API DTO types
  validation/ Shared Zod schemas (env, search, graph, auth, capsules, trails)
  db/         Prisma 6 unified graph schema, trigram/graph indexes, seed data
```

## Quick start (local preview + full stack)

1. Install workspace dependencies:

   ```bash
   pnpm install
   ```

2. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

   Keep `TMDB_API_READ_ACCESS_TOKEN`, `SESSION_SECRET`, and `ADMIN_API_KEY` strictly server-side.

3. Start PostgreSQL and Redis via Docker:

   ```bash
   pnpm docker:up
   ```

4. Generate Prisma client, push schema, apply `pg_trgm` / traversal indexes, and seed the curated starter graph:

   ```bash
   pnpm db:generate
   pnpm db:push
   pnpm db:indexes
   pnpm db:seed
   ```

5. Build shared packages and start the apps:

   ```bash
   pnpm run build:packages
   pnpm dev:api
   pnpm dev:worker
   pnpm dev:web
   ```

   - Web app: [http://localhost:3000](http://localhost:3000)
   - API health: [http://localhost:4000/health](http://localhost:4000/health)
   - API metrics: [http://localhost:4000/metrics](http://localhost:4000/metrics)

> Read-only discovery pages (`/explore`, `/entity/[slug]`, `/rabbit-hole`, `/afterhours`, `/archive`, `/capsules`) clearly badge `LIVE GRAPH API` when connected to NestJS + PostgreSQL, and fall back to a labeled `LOCAL PREVIEW` mirror of the curated seed graph when the API is offline. Auth, personal library, saved trails, Cultural DNA, and capsule creation require the live API and database.

## Web routes

- `/` — Editorial homepage, discovery console, interactive Rabbit Hole teaser, Afterhours, Archive, Capsules
- `/explore` — Universal fuzzy search with kind/decade/country/mood/genre/movement filters and cursor pagination
- `/entity/[slug]` — Dossier with credits, provenance, factual vs. inferred relationships, library actions
- `/rabbit-hole` — Interactive React Flow graph (1–3 hops, factual/inferred filters, edge/node inspector, trail saving)
- `/afterhours` — Curated mood taxonomy with explainable weighted scoring breakdown
- `/archive` — Countries, decades, genres, movements, creators, and chronological timeline
- `/capsules` & `/capsules/[slug]` — Curated shareable collections + creator form
- `/universe` — Account auth, Saved vs. Consumed library, saved trails, and honest Cultural DNA
- `/credits` — TMDB, MusicBrainz, and Wikidata attribution and provenance rules

## Checks

```bash
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
```

## Key API endpoints

- `GET /health` · `GET /metrics`
- `GET /v1/search` — fuzzy search + filters + cursor pagination + facets
- `GET /v1/entities/:slug` — entity dossier, credits, external IDs, relationships
- `GET /v1/graph/:slug` — bounded 1–3 hop recursive PostgreSQL CTE traversal with Redis cache
- `GET /v1/afterhours` · `GET /v1/afterhours/:moodSlug` — explainable weighted ranking
- `GET /v1/archive` — Archive facets & timeline
- `GET /v1/capsules` · `GET /v1/capsules/:slug` · `POST /v1/capsules` · `PATCH /v1/capsules/:id` · `DELETE /v1/capsules/:id`
- `POST /v1/auth/register` · `POST /v1/auth/login` · `POST /v1/auth/logout` · `GET /v1/auth/me`
- `GET /v1/me/library` · `POST /v1/me/library` · `DELETE /v1/me/library/:entityId`
- `GET /v1/me/trails` · `POST /v1/me/trails` · `POST /v1/me/activity` · `GET /v1/me/dna`
- `GET /v1/ingestion/jobs` · `POST /v1/ingestion/enqueue` (requires `ADMIN` role or `x-admin-api-key`)
