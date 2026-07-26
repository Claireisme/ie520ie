# Database

Stage 5 defines the durable data model required by `develop.md`.

## Current MVP Behavior

The app currently reads seed data from `data/seed/areas.seed.json`. This keeps local development runnable without requiring a Postgres server.

## Production Target

Use `db/schema.sql` with Postgres + PostGIS. The API repository is already isolated behind `lib/areas/repository.ts`, so the file-backed seed source can later be replaced by database queries without changing the Web map component or API route contracts.

## Tables

- `areas`
- `data_sources`
- `user_feedback`
- `score_history`
- `api_clients`
- `map_layer_versions`
