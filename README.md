# Ireland Safety Index Navigator

Web-first safety index map for Ireland, designed with an API-first backend so the same data can later power mobile apps and third-party integrations.

## Current Development Stage

This repository is following `develop.md` strictly.

- Stage 17/17: MVP ready for local testing
- Dublin coverage: 22 Dublin postal districts plus A94, A96, and K78 Eircode routing-key areas generated from the Autoaddress.ie Dublin Postcode Boundaries dataset, with official aggregate risk alerts shown as point markers
- Progress details: `docs/progress.md`
- Launch checklist: `docs/launch-checklist.md`
- Deployment plan: `docs/deployment-plan.md`
- Greater Dublin Area expansion plan: `docs/greater-dublin-area-expansion.md`

## Tech Choices

- Frontend: Next.js + React
- Map rendering: Leaflet
- Base map data/provider: OpenStreetMap-style raster tiles, configured through environment variables
- Backend/API: Next.js Route Handlers under `/api/v1`

## Local Development

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

Useful local pages:

- Home map: `http://localhost:3000`
- API docs: `http://localhost:3000/api-docs`
- Data sources: `http://localhost:3000/data-sources`
- Disclaimer: `http://localhost:3000/disclaimer`
- Privacy: `http://localhost:3000/privacy`
- Feedback admin login: `http://localhost:3000/ie-admin`

Health check:

```bash
curl http://localhost:3000/api/v1/health
```

Local address safety score:

```bash
curl "http://localhost:3000/api/v1/safety-score/address?query=Temple%20Bar"
```

## Production / Public Beta Deployment

Recommended first deployment target: Vercel public beta.

Required commands before deployment:

```bash
npm run validate
npm run build
```

Production hosting should use the platform's Next.js build/start flow. Do not
run `npm run dev` in production.

Required production environment variables:

```text
ADMIN_TOKEN=<long-random-secret>
NEXT_PUBLIC_MAP_TILE_URL=<production-approved tile URL>
NEXT_PUBLIC_MAP_ATTRIBUTION=<tile attribution text>
```

Optional geocoding variables, only when a compliant provider and rate limits are
ready:

```text
GEOCODING_PROVIDER=nominatim
NOMINATIM_USER_AGENT=<project/version contact>
```

See `docs/deployment-plan.md` and `docs/launch-checklist.md` before publishing
the URL beyond a small beta audience.

Address search now uses a provider chain: local seed, local cache, and optional
Nominatim/OpenStreetMap. Nominatim is disabled by default so local validation
does not depend on network access. To enable it:

```bash
GEOCODING_PROVIDER=nominatim
NOMINATIM_USER_AGENT="IrelandSafetyIndexNavigator/0.1 contact@example.com"
```

Resolved Nominatim results are cached in `data/runtime/geocode-cache.json`.
Address score responses include `geocoding_provider`, `geocoding_cache_hit`,
`geocoding_confidence`, and `coordinate_source` for Web and future App clients.

Public `/api/v1` responses now use a stable App/API contract envelope. Existing
business fields remain at the response root, and every successful response also
includes `contract` and `meta`:

```json
{
  "score": 74,
  "contract": {
    "api_version": "v1",
    "contract_version": "2026-07-26.1"
  },
  "meta": {
    "request_id": "...",
    "generated_at": "2026-07-26T00:00:00.000Z",
    "cache_profile": "short",
    "cache_ttl_seconds": 60,
    "data_version": "2026-07-23",
    "path": "/api/v1/safety-score"
  }
}
```

Errors use the same `contract` and `meta` wrapper beside `error`, so future App
clients can handle success and failure consistently. Breaking response changes
must use a new API version rather than silently changing `/api/v1`.

The coordinate, address, area, and map-layer APIs now include
`candidate_crime_signal` when an area has reviewed candidate crime-rate data, and
`official_alert` when official aggregate Garda Division records cross the alert
threshold. These alert records power the Web 🚨 markers and future App/API
clients, but they are not street-level incident records. `official_alert`
includes trigger reasons, source/overlap metrics, ranked offence-group records,
and caveats so App/API clients can explain why a marker appears.

The separate scoring-readiness layer controls whether candidate crime-rate data
can enter score calibration and whether an area has enough evidence for v1
manual review:

```bash
npm run scoring:readiness
```

This writes `data/processed/scoring-readiness.json`. Areas marked
`eligible_candidate_calibration` can apply a capped candidate adjustment during
`npm run scores:recalculate`; blocked areas keep ignoring the candidate rate.
The stricter `eligible_for_v1_review` flag requires candidate rate data,
population denominators, display/source overlap thresholds, and alert
explanation details. The adjustment remains non-production and is exposed
through `candidate_score_calibration_applied`, `candidate_score_calibration`,
`score_version`, `score_production_status`, and `v1_readiness_status` for Web
and future App clients.

Generate score explanations after score recalculation:

```bash
npm run scores:explain
```

This writes `data/processed/score-explanations.json` and attaches
`score_explanation` to public area/API responses. The explanation object records
the baseline score, current score, total score delta, approved-feedback usage,
candidate crime-rate usage, blocked data reasons, input summaries, and
`production_ready: false`. It also records v1 review readiness and blocker
labels so clients can distinguish prototype scores from review-ready candidate
scores.

Expand the Dublin-first prototype coverage seed:

```bash
npm run coverage:dublin
```

This generates 22 Dublin postal-district polygons, 3 selected Eircode
routing-key polygons (`A94`, `A96`, `K78`), 75 local search places, baseline
inputs, and initial Garda Division estimates. The display geometry is imported
from `data/raw/boundaries/dublin-postcode-boundaries-autoaddress.geojson` where
routing keys match. That file comes from the Autoaddress.ie Dublin Postcode
Boundaries dataset on Zenodo under CC BY 4.0; it is a reviewed open-data
candidate for MVP display geometry, not an official An Post production
boundary.

Plan the next Greater Dublin Area expansion:

```text
docs/greater-dublin-area-expansion.md
data/seed/gda-expansion-candidates.json
```

The plan keeps the expansion gated: candidate areas should not be shown as
production-like scores until boundary, population denominator, Garda overlap,
candidate crime-rate, and v1 review gates are explicit.

Generate the processed GDA expansion manifest:

```bash
npm run coverage:gda:plan
npm run coverage:gda:boundaries
npm run coverage:gda:fallback-boundaries
npm run coverage:gda:bbox
npm run coverage:gda:overlaps
npm run coverage:gda:mapping-review
npm run coverage:gda:score-prep
npm run coverage:gda:publish
npm run coverage:gda:blockers
```

This writes `data/processed/gda-expansion-plan.json` and keeps the expansion in
`planning_only_not_map_published` status until reviewed boundaries are selected.
The selected first display boundary source is CSO Urban Areas 2022 Generalised
20m. It is cached at `data/raw/boundaries/gda-display-boundaries.geojson`, with
matched candidate output in `data/processed/gda-display-boundary-selection.json`
and `data/processed/gda-display-boundaries.selected.geojson`.
The GDA boundary bbox prep writes `data/processed/gda-boundary-bbox-prep.json`,
`data/raw/boundaries/small-area-2022-gda-bbox.geojson`, and
`data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson`.
The GDA denominator/overlap prep writes
`data/processed/gda-display-areas.wgs84.geojson`,
`data/processed/gda-small-area-display-overlaps.json`,
`data/processed/gda-garda-division-display-overlaps.json`,
`data/processed/gda-area-denominators.json`, and
`data/processed/gda-denominator-overlap-prep.json`. Current prep status: all 13
GDA candidates have denominator and Garda overlap rows, including 4 fallback
proxy areas built from reviewed Dublin postcode/routing-key components. These
files remain non-production.
The GDA CJQ06 score prep writes
`data/processed/gda-cjq06-area-crime-signals.json`,
`data/processed/gda-scoring-readiness.json`,
`data/processed/gda-score-prep.json`,
`data/processed/gda-score-explanations.json`, and
`data/processed/gda-cjq06-score-prep.json`. The GDA Garda mapping review writes
`data/processed/gda-garda-mapping-review.json`. Current prep status: all 13 GDA
candidates have CJQ06 candidate signals, 11 are score-prep-ready for review, 0
need old/new Garda mapping review, and 0 remain blocked pending fallback
boundaries. These files are not production-ready.
The GDA map publication gate writes
`data/processed/gda-map-publication-qa.json` and merges reviewable GDA prototype
features into `data/runtime/areas.current.json`. Current publication status: 12
GDA display areas are shown on the map as non-production review features, 11
have review-ready candidate scores, and 1 is a blocked context area because its
primary display overlap is below the current threshold. The broad
`Dundrum / Sandyford` fallback composite is retained in processed audit data but
is not map-published, because separate Dublin 14, Dublin 16, and Dublin 18 areas
are preferred for the visible map.
The GDA blocker audit writes `data/processed/gda-blocker-audit.json`. Current
audit status: 13 GDA candidates, 11 score-ready, 2 blocked in audit, 12
map-published, 1 not map-published by design, 0 needing fallback display
boundaries, and 0 needing old/new Garda mapping review.
The fallback boundary prep writes `data/processed/gda-fallback-boundary-prep.json`
and `data/processed/gda-fallback-display-boundaries.geojson`. Current prep
status: 4 fallback display boundaries prepared from 7 reviewed Dublin
postcode/routing-key components. Denominator and overlap have been rebuilt for
them; 3 fallback proxy areas are now map-published as non-production prototype
features, while the broad Dundrum / Sandyford composite is kept out of the map.

Verify seed data:

```bash
npm run seed:verify
```

Audit map coverage geometry:

```bash
npm run qa:coverage
```

This writes `data/processed/map-coverage-qa.json`, which lists low official
boundary coverage, same-layer polygon overlaps, expected cross-layer overlaps,
and grid-based internal gap hints. Current status after the boundary upgrade:
0 low-coverage areas, 0 same-layer overlaps, and 2 low-priority internal gap
hints.

Run the complete local validation flow:

```bash
npm run validate
```

## Notes

The first map provider uses OpenStreetMap's public tile URL as a development default. Production should move to a provider with explicit usage terms or a self-hosted tile strategy, as described in `Ireland_Safety_Map_Requirements_CN.md`.

Stage 5 currently uses `data/seed/areas.seed.json` as the local durable seed source. The production database target is documented in `db/schema.sql`.

Public data research is tracked in `docs/data-sources.md`.

Generate the first baseline scoring scaffold:

```bash
npm run baseline:generate
```

Generate the baseline v1 real-data preparation scaffold:

```bash
npm run baseline:v1:generate
```

Baseline v1 planning is documented in `docs/baseline-v1-scoring.md`. The current v1 output is not production-ready; it records source choices, scoring weights, geography caveats, and output contracts before official CSO/PxStat crime data is imported.

Register CSO Recorded Crime candidate tables and create the pending area-level crime signal contract:

```bash
npm run data:cso:import
```

To attempt a live CSO/PxStat metadata refresh, run:

```bash
npm run data:cso:import -- --refresh
```

The live refresh requires network access and still needs table/dimension review before any score is treated as real crime-derived data.

The first live metadata review is documented in `docs/cso-pxstat-live-metadata-review.md`. Current result: `CJQ06` is the best CSO primary candidate because it has Quarter, Garda Division, and Type of Offence dimensions. It still requires a reviewed Garda old-to-new division mapping and rate normalization before any area score can become production-ready.

Process cached or live `CJQ06` into Garda Division and provisional app-area signals:

```bash
npm run data:cso:cjq06:process
```

To refresh the live CJQ06 dataset before processing:

```bash
npm run data:cso:cjq06:process -- --refresh
```

This writes:

- `data/raw/cso/cjq06.json`
- `data/processed/cjq06-division-crime-signals.json`
- `data/processed/area-crime-signals.json`

These outputs are not production-ready. The pipeline now has population denominators and Garda 2025 boundary overlaps, but `CJQ06` uses the older 28-division code system while the current Garda boundary layer uses the 2025 Operating Model divisions.

Prepare denominator and geography crosswalk contracts:

```bash
npm run data:denominators:import
npm run data:small-area:overlap
npm run data:geo:crosswalk
npm run data:garda:overlap
```

These write:

- `data/raw/cso/saps-population-source-status.json`
- `data/raw/cso/saps-2022-small-area.csv`
- `data/raw/boundaries/small-area-2022-dublin-bbox.geojson`
- `data/raw/boundaries/garda-divisions-2025-dublin-bbox.geojson`
- `data/processed/saps-small-area-population-index.json`
- `data/processed/small-area-display-overlaps.json`
- `data/processed/garda-division-display-overlaps.json`
- `data/processed/area-denominators.json`
- `data/processed/geography-crosswalk.json`

The denominator source selected for import is CSO Census 2022 SAPS. The importer now caches the official Small Area CSV locally and extracts `GEOGID`, `GEOGDESC`, and `T1_1AGETT` into a reusable population index. The current verified index contains 18,919 Small Areas and a resident population total of 5,149,139, matching the national summary row in the CSV.

To refresh the live SAPS population source before rebuilding the index:

```bash
npm run data:denominators:import -- --refresh
```

Build display-area population denominators from cached or live Small Area boundaries:

```bash
npm run data:small-area:overlap
```

To refresh the live Small Area boundary query before rebuilding overlaps:

```bash
npm run data:small-area:overlap -- --refresh
```

Current app-area denominators are computed from CSO SAPS population plus Tailte/CSO Small Area 2022 generalised boundary overlap. The current display areas are prototype postal-district approximations, so these denominators are suitable for pipeline development but still need official boundary review before production scoring.

The preferred Garda boundary source selected for crime-count crosswalk validation is the Garda Administration Boundaries Map, with CSO Garda District boundary files as a historic fallback. Per-1,000-person crime rates are still not production-ready because Garda Division incident counts must also be apportioned to app display areas by reviewed Garda boundary overlap.

Build display-area Garda Division overlaps from cached or live Garda 2025 boundaries:

```bash
npm run data:garda:overlap
```

To refresh the live Garda Division boundary query before rebuilding overlaps:

```bash
npm run data:garda:overlap -- --refresh
```

The current overlap output records the primary 2025 Garda Division for each prototype display area. It deliberately marks a code-system mismatch because `CJQ06` uses older D.M.R. division codes (`61`-`66`) while the live Garda boundary source uses 2025 codes such as `0601`, `0602`, and `0605`.

Review candidate old-to-new Garda Division mappings:

```bash
npm run data:garda:mapping-review
```

This writes:

- `data/processed/garda-division-code-system-review.json`

Current Dublin-core review result: 5 of 6 old CJQ06 D.M.R. divisions have a
name-aligned candidate in the Garda 2025 boundary layer. `D.M.R. Eastern`
remains unresolved for the older Dublin-core review file. The GDA-specific
review is separate and writes `data/processed/gda-garda-mapping-review.json`,
where DMR EAST is accepted for non-production GDA candidate review.

The Web map renders colored regions by Dublin postal district and selected
Eircode routing keys. It also shows separate 🚨 markers where the official
aggregate signal crosses the current alert threshold. Clicking a marker opens
the official aggregate offence-group records behind that alert. These records
come from Garda Division-level CSO `CJQ06` statistics and are not road-level or
real-time incident logs.

The Web detail panel now surfaces this candidate crime-rate status per area:
computed areas show the candidate per-1,000-resident rate, source period,
population denominator, source Garda geography, and overlap percentage; blocked
areas show the human-readable blocker reason. These values are for data-pipeline
review first. A separate scoring status panel shows whether the candidate rate
has entered capped calibration for the currently displayed score.

The Web detail panel also shows a compact score explanation, while API clients
receive the full structured `score_explanation` object.

Probe boundary resource availability:

```bash
npm run data:boundaries:import -- --refresh
```

App integration notes are tracked in `docs/app-integration.md`.

## Local Admin

The admin page is intentionally not linked from the public map UI.

Local admin login:

```text
http://localhost:3000/ie-admin
```

The local default admin token is `dev-admin-token`. In production, admin APIs
return `ADMIN_TOKEN_NOT_CONFIGURED` if `ADMIN_TOKEN` is missing instead of
falling back to the development token.

Set a production value before deployment:

```bash
ADMIN_TOKEN=your-secure-token
```

The admin review page supports status filters, area/comment search, sorting,
single-item review, bulk approve/reject/flag actions, required flag reasons,
review reason tracking, and CSV export of the current filtered result set.
