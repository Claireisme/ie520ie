create extension if not exists postgis;
create extension if not exists pgcrypto;

create table if not exists data_sources (
  id text primary key,
  name text not null,
  url text,
  license text,
  coverage text,
  last_imported_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists areas (
  id text primary key,
  name text not null,
  type text not null,
  geometry geometry(Polygon, 4326) not null,
  score integer not null check (score >= 0 and score <= 100),
  level text not null,
  color text not null,
  confidence numeric(4, 3) not null check (confidence >= 0 and confidence <= 1),
  updated_at date not null,
  source_summary jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists areas_geometry_gix on areas using gist (geometry);
create index if not exists areas_type_idx on areas (type);
create index if not exists areas_score_idx on areas (score);

create table if not exists user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  area_id text references areas(id),
  lat numeric(9, 6),
  lon numeric(9, 6),
  rating integer not null check (rating >= 0 and rating <= 100),
  comment text,
  status text not null default 'pending',
  weight numeric(5, 3) not null default 0.250,
  created_at timestamptz not null default now(),
  moderated_at timestamptz
);

create index if not exists user_feedback_area_idx on user_feedback (area_id);
create index if not exists user_feedback_status_idx on user_feedback (status);
create index if not exists user_feedback_created_idx on user_feedback (created_at);

create table if not exists score_history (
  id uuid primary key default gen_random_uuid(),
  area_id text not null references areas(id),
  score integer not null check (score >= 0 and score <= 100),
  level text not null,
  confidence numeric(4, 3) not null check (confidence >= 0 and confidence <= 1),
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists score_history_area_idx on score_history (area_id);
create index if not exists score_history_created_idx on score_history (created_at);

create table if not exists api_clients (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  client_type text not null,
  api_key_hash text not null unique,
  rate_limit_per_minute integer not null default 60,
  rate_limit_per_day integer not null default 5000,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists api_clients_type_idx on api_clients (client_type);
create index if not exists api_clients_status_idx on api_clients (status);

create table if not exists map_layer_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  area_scope text not null,
  data_hash text not null,
  generated_at timestamptz not null default now(),
  expires_at timestamptz,
  notes text
);

create index if not exists map_layer_versions_scope_idx on map_layer_versions (area_scope);
