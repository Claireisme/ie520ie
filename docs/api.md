# API Documentation

Base path:

```text
/api/v1
```

All API responses are JSON. Public read APIs are versioned and designed for Web, future App clients, and limited third-party use.

## Response Contract

Current contract:

```text
api_version: v1
contract_version: 2026-07-26.1
minimum_supported_app_version: 0.1.0
stability: mvp_contract
production_ready: false
```

Successful public responses keep their business fields at the top level and add
two stable fields:

```json
{
  "score": 74,
  "contract": {
    "api_version": "v1",
    "contract_version": "2026-07-26.1",
    "minimum_supported_app_version": "0.1.0",
    "stability": "mvp_contract",
    "production_ready": false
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

App clients should read `/api/v1/app/config` on startup, cache by the returned
TTL hints, and treat additive fields as backwards-compatible. Breaking changes
require a new API version. `/api/v1` will keep score fields such as `score`,
`level`, `color`, `area_id`, `score_version`, `score_production_status`,
`v1_readiness_status`, `score_explanation`, and `official_alert` stable for
future mobile clients.

The current Dublin-first prototype exposes 22 approximate postal-district areas
plus 3 selected Eircode routing-key areas: `A94`, `A96`, and `K78`. The map no
longer renders low-priority filler polygons; wider Dublin coverage gaps are left
uncolored until reviewed postal-district, Eircode routing-key, or official
boundary data is added. Official aggregate risk alerts are exposed separately as
point markers and structured API fields, not as street-level incident claims.

## Health

```http
GET /api/v1/health
```

## App Config

```http
GET /api/v1/app/config
```

Returns API version, default Dublin viewport, supported endpoint templates, cache TTLs, and app privacy expectations.
It also returns the response contract, supported geometry types, stable score
fields, and known score/readiness status values for mobile clients.

## Safety Score By Coordinates

```http
GET /api/v1/safety-score?lat=53.3498&lon=-6.2603
```

Example response:

```json
{
  "score": 74,
  "level": "Safe",
  "color": "#7BC96F",
  "area": "Dublin 2",
  "area_id": "dublin-2",
  "confidence": 0.44,
  "updated_at": "2026-07-23",
  "sources": [
    "baseline_v0",
    "cso_crime_justice",
    "garda_statistics",
    "smart_dublin",
    "candidate_crime_rate_calibration"
  ],
  "candidate_crime_signal": {
    "status": "available",
    "crime_rate_per_1000_residents": 60.43,
    "source_table_id": "CJQ06",
    "source_period_label": "2025Q1-2025Q4",
    "production_ready": false,
    "official_records": [
      {
        "offence_label": "Theft and related offences (08)",
        "source_incident_count": 7775,
        "record_note": "Official CJQ06 Garda Division aggregate; not a street-level incident record."
      }
    ]
  },
  "official_alert": {
    "status": "active",
    "severity": "high",
    "source_table_id": "CJQ06",
    "source_period_label": "2025Q1-2025Q4",
    "source_geography": "D.M.R. South Central Garda Division",
    "records": [
      {
        "offence_label": "Theft and related offences",
        "source_incident_count": 4720,
        "record_note": "Official CJQ06 Garda Division aggregate; not a street-level incident record."
      }
    ],
    "caveat": "该警报来自 CSO CJQ06 Garda Division 聚合数据和原型区域映射，不代表具体街道或实时事件。"
  },
  "scoring_readiness_status": "eligible_candidate_calibration",
  "candidate_score_calibration_applied": true,
  "score_explanation": {
    "current_score": 69,
    "baseline_score": 74,
    "total_delta_from_baseline": -5,
    "used_user_feedback": false,
    "used_candidate_crime_rate": true,
    "candidate_crime_rate_delta": -5,
    "production_ready": false,
    "summary_label": "当前 69 分，baseline 为 74 分；未纳入审核反馈；候选犯罪率校准 -5 分。"
  }
}
```

Cache policy: short cache, currently `60s` with stale revalidation.

`candidate_crime_signal` describes the candidate official crime-rate pipeline.
`scoring_readiness_status` and `candidate_score_calibration_applied` describe
whether that candidate signal was allowed to affect the current score. Candidate
calibration is small-weight, capped by config, and still marked non-production.
`eligible_for_v1_review`, `v1_readiness_status`, and `v1_review_blockers`
describe the stricter v1 review gate. A score can be candidate-calibrated while
still being blocked from v1 review if source overlap, display overlap, population
thresholds, or alert explanation requirements are not met.

`official_alert` is present only when the official aggregate crime signal crosses
the current alert threshold. It is designed for Web markers and future App/API
clients. Its `records` are top offence groups from official CSO/PxStat `CJQ06`
Garda Division aggregates, not exact road-level events.

The alert object now includes structured explanation fields:

- `trigger_reasons`: why the alert marker appears, including the value and threshold.
- `metrics`: source division event count, overlap percentages, denominator population, estimated display-area incidents, and candidate per-1,000-resident rate where available.
- `records`: ranked top offence groups with source division counts, source share, optional display-area apportioned counts, and optional per-1,000-resident rates.
- `caveats`: user-facing warnings that the alert is an official aggregate statistic, not a street-level or real-time incident feed.

`score_explanation` is the audit-friendly explanation object for Web, App, and
third-party clients. It includes the baseline score, current score, total delta,
whether approved feedback was used, whether candidate crime-rate calibration was
used, blocked data reasons, source input summaries, and the current production
readiness flag.

Scoring v1 readiness fields:

- `score_version`: current score generation path, such as `baseline_v0_candidate_v1_review`.
- `score_production_status`: production state, currently never a final official score.
- `eligible_for_v1_review`: whether the area has enough candidate evidence for manual v1 review.
- `v1_readiness_status`: `v1_review_ready`, `candidate_calibration_only`, or `blocked`.
- `v1_review_blockers`: human-readable reasons that prevent v1 review.

## Safety Score By Address

```http
GET /api/v1/safety-score/address?query=Temple%20Bar
```

This endpoint uses a provider chain:

1. `local_seed`
2. `local_cache`
3. `nominatim`, only when `GEOCODING_PROVIDER=nominatim`

Successful responses include geocoding metadata:

```json
{
  "matched_address": "Temple Bar, Dublin",
  "geocoding_provider": "local_seed",
  "geocoding_status": "matched_local_seed",
  "geocoding_cache_hit": false,
  "geocoding_confidence": 0.95,
  "coordinate_source": "seed"
}
```

Nominatim is disabled by default so local validation does not require network
access. To enable it in development or production, set:

```bash
GEOCODING_PROVIDER=nominatim
NOMINATIM_USER_AGENT="IrelandSafetyIndexNavigator/0.1 contact@example.com"
```

Nominatim results are cached in `data/runtime/geocode-cache.json`. Production
should move this cache to the database and keep strict address lookup rate
limits.

Cache policy: long cache, currently `3600s` with stale revalidation.

## Areas

```http
GET /api/v1/areas
GET /api/v1/areas?bbox=-6.40,53.25,-6.10,53.45
GET /api/v1/areas/dublin-2
```

The `bbox` format is:

```text
minLon,minLat,maxLon,maxLat
```

Area list responses return `feature_collection` at the top level. Area detail
responses return `area` at the top level. Both responses include `contract` and
`meta`.

## Map Layer

```http
GET /api/v1/map-layer?bbox=-6.40,53.25,-6.10,53.45&zoom=12
```

Returns a `layer_version`, `data_hash`, and a GeoJSON feature collection for the current map viewport.
The layer response also includes `contract` and `meta`; Web and App clients can
continue reading `feature_collection` directly from the top level.

## Feedback

```http
POST /api/v1/feedback
Content-Type: application/json
```

Request:

```json
{
  "area_id": "dublin-2",
  "rating": 72,
  "comment": "Felt fine around the main streets in the evening.",
  "tags": []
}
```

Response:

```json
{
  "id": "feedback-id",
  "status": "pending",
  "message": "Feedback received. It will not affect map scores until reviewed and aggregated.",
  "remaining_submissions": 4
}
```

Feedback does not directly alter map scores. Only approved feedback can affect scores after the recalculation job runs.
Feedback success and validation errors also include the public API `contract`
and `meta` fields. Feedback responses use `cache_profile: none`.

## Admin APIs

Admin APIs require:

```http
x-admin-token: <ADMIN_TOKEN>
```

```http
GET /api/v1/admin/feedback
PATCH /api/v1/admin/feedback
GET /api/v1/admin/metrics
```

Feedback review list query parameters:

```http
GET /api/v1/admin/feedback?status=pending&area_id=dublin&q=quiet&sort=newest
```

Supported `sort` values: `newest`, `oldest`, `rating_high`, `rating_low`, and
`area`.

Single review action:

```json
{
  "id": "feedback-id",
  "status": "approved",
  "review_reason": "Looks valid"
}
```

Bulk review action:

```json
{
  "ids": ["feedback-id-1", "feedback-id-2"],
  "status": "flagged",
  "review_reason": "Needs manual verification"
}
```

`status` can be `approved`, `rejected`, or `flagged`. Flagged feedback requires
a `review_reason` so future reviewers can understand why it was held back.

## Error Format

```json
{
  "error": {
    "code": "INVALID_BBOX",
    "message": "bbox must use minLon,minLat,maxLon,maxLat",
    "details": {}
  },
  "contract": {
    "api_version": "v1",
    "contract_version": "2026-07-26.1"
  },
  "meta": {
    "request_id": "uuid",
    "generated_at": "2026-07-26T00:00:00.000Z",
    "cache_profile": "none",
    "cache_ttl_seconds": 0,
    "data_version": null,
    "path": "/api/v1/map-layer"
  }
}
```

## Rate Limits

Current MVP limits:

- Feedback: 5 submissions per client per hour.
- Address/geocoding: currently local seed only; production geocoding must add stricter limits.
- API clients: `data/seed/api-clients.seed.json` reserves separate Web and future App client profiles.

## Disclaimer

Safety scores are relative references only. They do not replace official Garda, CSO, emergency, legal, or professional advice.
