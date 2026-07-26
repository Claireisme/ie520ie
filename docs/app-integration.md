# App Integration Preparation

Stage 16 prepares the backend for a future iOS/Android app without changing the Web-first MVP.

## Principle

The App must reuse the same `/api/v1` API as the Web client. It must not duplicate safety scoring, color mapping, area matching, feedback weighting, or moderation rules locally.

## Recommended App Startup Flow

1. Call `GET /api/v1/app/config`.
2. Read `api_version`, `contract_version`, cache TTLs, supported endpoints, and minimum supported app version.
3. Load the initial map viewport around Dublin.
4. Call `/api/v1/map-layer?bbox=&zoom=` for viewport data.
5. Use `/api/v1/safety-score?lat=&lon=` for current-location scoring.
6. Use `/api/v1/safety-score/address?query=` only when the user explicitly searches.
7. Read address-search metadata such as `geocoding_provider`, `geocoding_cache_hit`, `geocoding_confidence`, and `coordinate_source` before showing a match as precise.

## API Contract Rules

Every public `/api/v1` response includes a stable envelope:

```json
{
  "contract": {
    "api_version": "v1",
    "contract_version": "2026-07-26.1",
    "minimum_supported_app_version": "0.1.0"
  },
  "meta": {
    "request_id": "uuid",
    "generated_at": "2026-07-26T00:00:00.000Z",
    "cache_profile": "short",
    "cache_ttl_seconds": 60,
    "data_version": "2026-07-23",
    "path": "/api/v1/safety-score"
  }
}
```

Successful responses keep domain fields such as `score`, `area_id`, `color`,
`feature_collection`, or `area` at the top level for simple client access.
Errors return `error`, `contract`, and `meta` at the top level. App clients
should log `meta.request_id` with bug reports and use `contract_version` to
detect compatibility changes.

Allowed `/api/v1` changes:

- Add optional fields.
- Add enum values only after documenting them in `/api/v1/app/config`.
- Change cache TTLs through config.

Breaking changes require a new API version, such as `/api/v2`.

## Privacy

- Do not store precise location history by default.
- Cache only recent viewed areas and layer summaries.
- Show `updated_at` and `confidence` whenever displaying a score.
- Use a separate App API client key in production.

## Cache Strategy

- `map-layer`: cache by `bbox + zoom + layer_version`.
- `areas`: cache by `area_id` and `layer_version`.
- `safety-score`: short cache.
- `address`: longer cache because geocoding is expensive.
- feedback submission: never cache.

Use the `meta.cache_profile` and `meta.cache_ttl_seconds` values from each
response as the client-side cache source of truth.

## Address Search

The Web API now uses a geocoding provider chain. It first checks local seed
places, then `data/runtime/geocode-cache.json`, then Nominatim only when
`GEOCODING_PROVIDER=nominatim` is enabled. The App should display
`matched_address` and treat `geocoding_confidence` as a UI hint, not as a safety
score confidence.

If the API returns `ADDRESS_NOT_FOUND`, the address was not geocoded. If it
returns `AREA_NOT_COVERED`, the address was geocoded but the coordinate is
outside the current score coverage.

## Technology Options

- React Native: best if the Web team wants to share TypeScript knowledge.
- Flutter: good for consistent UI across iOS/Android.
- Native iOS/Android: highest platform control, highest maintenance cost.

Initial recommendation: React Native or Flutter, depending on developer availability.
