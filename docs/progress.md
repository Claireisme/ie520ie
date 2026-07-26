# Development Progress

This project follows `develop.md` strictly.

## Stage Count

There are 17 stages in total:

```text
Stage 0 through Stage 16
```

## Current Progress

- Completed: Stage 0 through Stage 16
- Remaining: none
- Progress: 17 of 17 stages completed, 100%

## Final Handoff Check

- `npm run validate`: Passed
- Dublin coverage seed: 22 postal districts plus A94, A96, and K78 Eircode routing-key areas imported from the Autoaddress.ie Dublin Postcode Boundaries dataset; QA now reports 0 low-coverage areas and 0 same-layer overlaps
- Official aggregate risk alerts: Web/API expose 🚨 markers and structured `official_alert` records from CSO `CJQ06`
- Local home page: `http://localhost:3000` returns 200
- API docs page: `http://localhost:3000/api-docs` returns 200
- App config API: `/api/v1/app/config` returns app/mobile integration config
- Safety score API: `/api/v1/safety-score?lat=53.34&lon=-6.26` returns a Dublin area score
- Home page quick links: API docs, data sources, disclaimer, and privacy are linked from the map panel
- Admin page is intentionally unlisted in the public UI and is available at `/ie-admin`

## Stage Status

| Stage | Name | Status |
| --- | --- | --- |
| 0 | Project initialization and technical choices | Done |
| 1 | Basic map prototype | Done |
| 2 | Area boundaries and static safety layer | Done |
| 3 | Area detail panel | Done |
| 4 | Backend API foundation | Done |
| 5 | Database schema and seed persistence | Done |
| 6 | Address and local place search | Done |
| 7 | Viewport bbox and map-layer APIs | Done |
| 8 | Public data research and baseline scores | Done |
| 9 | User feedback entry | Done |
| 10 | Admin review and anti-abuse | Done |
| 11 | Crowdsourced score weighting | Done |
| 12 | Cache, rate limits, and cost control | Done |
| 13 | Mobile Web / PWA | Done |
| 14 | MVP launch preparation | Done |
| 15 | Open API documentation | Done |
| 16 | App integration preparation | Done |

## Post-MVP Improvement Progress

There are 5 follow-up improvement tracks:

```text
1. Boundary data upgrade
2. Official alert/event detail improvement
3. Scoring v1 production readiness
4. Mobile/App API contract hardening
5. Admin review enhancement
```

Current follow-up progress:

- Completed: 5 of 5
- Remaining: 0
- Current completed item: admin review enhancement
- Next item: post-MVP follow-up planning or user acceptance testing
- Active next planning item: Greater Dublin Area expansion

Boundary upgrade result:

- Imported `data/raw/boundaries/dublin-postcode-boundaries-autoaddress.geojson`.
- Converted Irish Transverse Mercator coordinates to WGS84 during seed generation.
- Added Polygon and MultiPolygon support to Web/API geometry handling.
- Rebuilt Small Area and Garda Division overlaps against the upgraded boundaries.
- Current coverage QA: 0 low-coverage areas, 0 same-layer overlaps, 2 low-priority internal gap hints.
- `npm run validate`: Passed.

Official alert/event detail result:

- `area-crime-signals.json` now includes `official_alert_detail` for each display area.
- Public `official_alert` responses include trigger reasons, source division metrics, overlap-derived area estimates, ranked offence-group records, and caveats.
- Web alert popups and detail cards show why a 🚨 marker appears instead of only listing raw offence labels.
- Alerts remain clearly labelled as official CSO/PxStat Garda Division aggregate records, not street-level or real-time incidents.

Scoring v1 production-readiness result:

- `scoring-readiness.json` now separates candidate score calibration from stricter v1 review readiness.
- Current summary: 25 areas total, 9 candidate-calibrated, 5 v1-review-ready, 4 calibration-only, 16 blocked.
- v1-review-ready areas currently include Dublin 1, Dublin 2, Dublin 11, Dublin 13, and K78 Lucan.
- Runtime areas expose `score_version`, `score_production_status`, `eligible_for_v1_review`, `v1_readiness_status`, `v1_readiness_label`, and `v1_review_blockers`.
- Score explanations include v1 readiness and blocker labels for Web, App, and third-party API clients.
- Scores remain non-production until manual review, source/legal checks, and launch governance are complete.

Mobile/App API contract hardening result:

- Added a shared `/api/v1` response contract with `api_version`, `contract_version`, minimum App version, stability, and deprecation policy.
- Public success responses now include `contract` and `meta` with request ID, generated time, cache profile, cache TTL, data version, and request path while keeping business fields at the top level.
- Public error responses now use the same `error`, `contract`, and `meta` structure for App-safe error handling.
- `/api/v1/app/config` documents endpoint templates, stable score fields, supported geometry types, score production states, and v1 readiness enum values.
- Web map fetching remains compatible with the new map-layer and area-detail response envelopes.

Admin review enhancement result:

- `/ie-admin` now includes summary counters, status filters, area/comment/reason search, sorting, current-result CSV export, and visible selection counts.
- Reviewers can approve, reject, or flag one item at a time or process all selected visible feedback in bulk.
- Flagged feedback requires a review reason; review reasons are persisted with the feedback record for later audit.
- `GET /api/v1/admin/feedback` supports `status`, `area_id`, `q`, and `sort` query parameters.
- `PATCH /api/v1/admin/feedback` supports both single `id` and bulk `ids` payloads.

## Coverage Expansion Planning

Greater Dublin Area expansion plan:

- Added `docs/greater-dublin-area-expansion.md`.
- Added `data/seed/gda-expansion-candidates.json`.
- Added `scripts/plan-gda-expansion.mjs`, `npm run coverage:gda:plan`, and `data/processed/gda-expansion-plan.json`.
- Added `scripts/import-gda-display-boundaries.mjs`, `npm run coverage:gda:boundaries`, `data/raw/boundaries/gda-display-boundaries.geojson`, `data/processed/gda-display-boundary-selection.json`, and `data/processed/gda-display-boundaries.selected.geojson`.
- Strict GDA scope uses Dublin City, Fingal, South Dublin, Dun Laoghaire-Rathdown, Kildare, Meath, and Wicklow.
- Louth is documented as a later commuter-belt candidate, not part of the first strict GDA import.
- The plan requires boundary, denominator, Garda overlap, candidate crime-rate, and v1 readiness gates before any new area looks production-ready.
- Selected first GDA display boundary source: CSO Urban Areas 2022 Generalised 20m, CC-BY-4.0, cached as raw GeoJSON.
- Current selection result: 13 GDA candidates, 9 fully matched to Urban Areas, 18 selected Urban Area features, 4 Dublin-suburb candidates requiring fallback boundaries.
- Added `scripts/prepare-gda-boundary-bbox.mjs`, `npm run coverage:gda:bbox`, `data/processed/gda-boundary-bbox-prep.json`, `data/raw/boundaries/small-area-2022-gda-bbox.geojson`, and `data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson`.
- Current GDA bbox: `-6.903606,52.702179,-5.932232,53.754104`.
- Current GDA boundary cache result: 7,208 Small Area features and 10 Garda Division features.
- Added `scripts/build-gda-denominators-and-overlaps.mjs`, `npm run coverage:gda:overlaps`, `data/processed/gda-display-areas.wgs84.geojson`, `data/processed/gda-small-area-display-overlaps.json`, `data/processed/gda-garda-division-display-overlaps.json`, `data/processed/gda-area-denominators.json`, and `data/processed/gda-denominator-overlap-prep.json`.
- Current GDA denominator/overlap result: 13 candidates, 13 computed display areas, 4 fallback proxy display areas, 0 fallback-blocked candidates, 13 SAPS population denominators, and 13 Garda 2025 overlap rows.
- Added `scripts/build-gda-cjq06-score-prep.mjs`, `npm run coverage:gda:score-prep`, `data/processed/gda-cjq06-area-crime-signals.json`, `data/processed/gda-scoring-readiness.json`, `data/processed/gda-score-prep.json`, `data/processed/gda-score-explanations.json`, and `data/processed/gda-cjq06-score-prep.json`.
- Current GDA CJQ06 score-prep result: 13 candidates, 13 CJQ06 candidate signals, 11 score-prep-ready rows, 0 old/new Garda mapping review blockers, and 0 fallback-boundary blockers.
- Added `scripts/publish-gda-map-layer.mjs`, `npm run coverage:gda:publish`, and `data/processed/gda-map-publication-qa.json`.
- Updated Web/API area types and UI labels for `greater_dublin_area`, `gda_town_prototype`, `gda_prototype_not_production`, and blocked GDA context areas.
- Current GDA publication result: 38 runtime areas total, including 25 Dublin areas and 13 published GDA prototype areas. Of the 13 GDA areas, 11 have review-ready candidate scores and 2 are blocked context areas. All 4 fallback proxy areas are now published as non-production prototype features.
- Current GDA expansion workflow progress: 6 of 6 steps complete.
- Remaining GDA expansion workflow: 0 of 6 steps.
- Next build item: user acceptance testing of the GDA prototype layer, then choose between fallback boundary import and manual old/new Garda mapping review.

## GDA Data Admission Hardening

There are 5 steps in this mainline:

```text
1. Audit GDA blocked reasons
2. Import or prepare fallback display boundaries
3. Rebuild GDA denominator and overlap
4. Review old CJQ06 to Garda 2025 mappings
5. Recalculate GDA readiness and publish updated layer
```

Current GDA data-admission progress:

- Completed: 5 of 5
- Remaining: 0 of 5
- Added `scripts/audit-gda-blockers.mjs`, `npm run coverage:gda:blockers`, and `data/processed/gda-blocker-audit.json`.
- Current blocker audit result: 13 GDA candidates, 11 score-ready, 2 blocked, 0 fallback-boundary blockers, and 0 old/new Garda mapping review blockers.
- Added `scripts/prepare-gda-fallback-boundaries.mjs`, `npm run coverage:gda:fallback-boundaries`, `data/processed/gda-fallback-boundary-prep.json`, and `data/processed/gda-fallback-display-boundaries.geojson`.
- Current fallback prep result: 4 fallback display boundaries prepared from 7 reviewed Dublin postcode/routing-key components. Tallaght uses Dublin 24, Clondalkin uses Dublin 22, Dun Laoghaire / Blackrock uses A94 + A96, and Dundrum / Sandyford uses Dublin 14 + Dublin 16 + Dublin 18.
- Rebuilt GDA denominator and overlap using the prepared fallback display boundaries. All 13 GDA candidates now have denominator and Garda overlap rows; the 4 fallback proxy areas remain non-production and are now visible after the final publication gate.
- Added `scripts/review-gda-garda-mappings.mjs`, `npm run coverage:gda:mapping-review`, and `data/processed/gda-garda-mapping-review.json`.
- Reviewed 7 old CJQ06 to Garda 2025 mappings for all 13 GDA candidates. DMR North/South/West/East are name-aligned; Kildare, Meath, and Wicklow are county-component candidate mappings inside combined 2025 divisions.
- Final publication gate result: 13 GDA prototype areas are published as non-production review features. 11 are score-prep-ready, 2 are blocked context areas, and all 4 fallback proxy areas are visible with non-production caveats.
- Next build item: user acceptance testing of the complete GDA prototype layer, then choose the next coverage/data-quality mainline.
