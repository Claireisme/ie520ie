# Public Data Source Research

This document tracks Stage 8 of `develop.md`: public source research, licensing notes, geographic fit, and the first baseline-score plan.

## Current Status

The app still uses `data/seed/areas.seed.json` for the visible MVP scores. These scores are marked as `prototype_seed` and should not be treated as official crime-derived scores.

The first baseline scoring scaffold is tracked in `data/seed/baseline-v0-inputs.json` and can generate `data/seed/areas.baseline-v0.generated.json` with:

```bash
npm run baseline:generate
```

This does not yet claim to be official crime-derived data. It proves the import and score-generation pipeline while the exact CSO/Garda tables and joins are still being confirmed.

Baseline v1 is now tracked separately as the real-data preparation track:

```bash
npm run baseline:v1:generate
```

Baseline v1 files:

- `docs/baseline-v1-scoring.md`
- `data/raw/boundaries/dublin-postcode-boundaries-autoaddress.geojson`
- `data/raw/cso/recorded-crime-table-candidates.json`
- `data/raw/cso/cjq06.json`
- `data/raw/cso/saps-population-source-status.json`
- `data/raw/cso/saps-2022-small-area.csv`
- `data/raw/boundaries/small-area-2022-dublin-bbox.geojson`
- `data/raw/boundaries/garda-divisions-2025-dublin-bbox.geojson`
- `data/processed/cjq06-division-crime-signals.json`
- `data/processed/saps-small-area-population-index.json`
- `data/processed/small-area-display-overlaps.json`
- `data/processed/garda-division-display-overlaps.json`
- `data/processed/garda-division-code-system-review.json`
- `data/processed/area-denominators.json`
- `data/processed/geography-crosswalk.json`
- `data/processed/area-crime-signals.json`
- `data/seed/baseline-v1-source-registry.json`
- `data/seed/baseline-v1-inputs.json`
- `data/seed/areas.baseline-v1.generated.json`
- `data/processed/baseline-v1-readme.md`

The current v1 output is a scaffold only. It records source selection, scoring weights, geography caveats, and output contracts before official CSO/PxStat crime data is imported.

## Candidate Sources

### 1. CSO Crime and Justice

- URL: https://www.cso.ie/en/statistics/crimeandjustice/
- Publisher: Central Statistics Office Ireland
- Status: official source confirmed
- Relevant content found: Crime and Justice category, including Recorded Crime, Recorded Crime Detection, Recorded Crime Victims and Suspected Offenders, and related justice statistics.
- Likely role: primary crime indicator source.
- Fit for MVP: high authority, but table selection and geographic granularity still need follow-up.
- Notes: CSO pages link to the CSO statistics database. Import should prefer machine-readable CSO/PxStat endpoints instead of scraping HTML pages.

Baseline v1 decision: selected as the primary crime signal source, pending exact PxStat table IDs and dimension mapping.

Current candidate tables:

- `CJA07`: annual Garda Station context candidate.
- `CJQ01`: national offence/time context candidate, rejected for area scoring because it has no geography dimension.
- `CJQ05`: Garda Region parent-context candidate.
- `CJQ06`: selected primary candidate for area crime signal, pending Garda Division to app-area mapping.
- `CJQ07`: fraud-only Garda Region context candidate, rejected for broad area scoring.
- `CJQ08`: fraud-only Garda Division context candidate.

These are registered by:

```bash
npm run data:cso:import
```

They remain candidates until live PxStat metadata, geography dimensions, and quality caveats are reviewed.

Live review result, 2026-07-24:

- `CJQ06` was selected as the best current primary candidate. It has `Statistic`, `Quarter`, `Garda Division`, and `Type of Offence` dimensions.
- `CJA07` has `Garda Station`, but it is annual rather than quarterly and needs station-to-area mapping.
- `CJQ05` has `Garda Region`, which is useful only as parent context.
- `CJQ01` has no geography dimension.
- `CJQ07` and `CJQ08` are fraud-specific context tables, not broad area scoring tables.
- No CSO-derived score should be published until Garda Division to app-area mapping and rate normalization are implemented.

CJQ06 processor status:

```bash
npm run data:cso:cjq06:process
```

The processor selects the latest 4 completed quarters and broad public-safety offence groups, then creates Garda Division relative incident signals and provisional app-area signals. Current outputs are not production-ready because they are not population-adjusted and use a manual low-confidence Garda Division to postal-district mapping.

Denominator and crosswalk status:

- Dublin display geography now uses the Autoaddress.ie Dublin Postcode Boundaries dataset where routing keys match. It covers the current 22 Dublin postal districts and selected Eircode routing keys (`A94`, `A96`, `K78`).
- The imported postcode boundary file uses Irish Transverse Mercator coordinates; `npm run coverage:dublin` converts it to WGS84 before writing map/runtime GeoJSON.
- CSO Census 2022 SAPS is selected as the primary population denominator source.
- The official CSO Small Areas 2022 SAPS CSV is now cached locally and parsed into a reusable Small Area population index keyed by `GEOGID`.
- The verified SAPS index contains 18,919 Small Areas and total resident population 5,149,139. The nationwide summary row is retained separately for sanity checking, not counted as a Small Area.
- Tailte/CSO Small Area 2022 generalised boundaries are now queried from the ArcGIS FeatureServer for the current Dublin display bbox and cached as GeoJSON.
- `small-area-display-overlaps.json` computes display-area resident populations by intersecting app display polygons with Small Area boundaries and apportioning SAPS population by overlap area.
- Garda Administration Boundaries are selected as the preferred Garda boundary source.
- Garda 2025 Division boundaries are now queried from the Garda Administration Boundaries ArcGIS map for the current Dublin display bbox and cached as GeoJSON.
- `garda-division-display-overlaps.json` computes the primary 2025 Garda Division and overlap percentage for each prototype display area.
- `garda-division-code-system-review.json` reviews candidate mappings between old CJQ06 D.M.R. division codes and Garda 2025 division codes.
- CSO Census 2011 Garda District boundary files are retained as a historic fallback.
- Current `area-denominators.json` has computed population denominators for 22 Dublin postal districts plus selected Eircode routing keys. These denominators remain non-production because the display boundary source still needs licence and boundary review before public scoring claims.
- Current `geography-crosswalk.json` includes Garda 2025 boundary overlaps and candidate old-to-new D.M.R. mapping review for 22 Dublin postal districts plus selected Eircode routing keys (`A94`, `A96`, `K78`). Eligible areas can produce candidate-only per-1,000-resident rates; blocked areas remain blocked because the old CJQ06 mapping is unresolved, conflicts with the primary 2025 boundary, or is split across current divisions.

Detailed notes: `docs/cso-pxstat-live-metadata-review.md`.

### 1b. Dublin Postcode Boundaries - autoaddress.ie

- URL: https://zenodo.org/records/4589220
- Publisher: Autoaddress.ie
- Status: selected display-boundary candidate
- Format: GeoJSON
- License: Creative Commons Attribution 4.0
- Coverage: Dublin postcode routing keys, including D01-D24 and selected A/K routing keys.
- Current use: replaces hand-drawn MVP display polygons for the 22 Dublin postal districts plus `A94`, `A96`, and `K78`.
- Notes: the dataset is derived from data.gov.ie Small Area boundaries and Eircode Routing Key data. It is a stronger open-data candidate than hand-drawn geometry, but it should still be described as a candidate boundary rather than an official An Post production boundary.

### 1a. CSO Recorded Crime Methodology

- URL: https://www.cso.ie/en/methods/crime/recordedcrime/
- Publisher: Central Statistics Office Ireland
- Status: methodology source confirmed
- Relevant content found: Recorded Crime is sourced from An Garda Siochana PULSE extracts and uses offence type, reporting period, and Garda administrative area.
- Likely role: methodology, caveats, and quality notes for score explanations.
- Notes: the app must explain that the date is based on reported crime, not necessarily occurrence date, and that Garda geography is not the same as postal district geography.

### 2. Garda Statistics

- URL: https://www.garda.ie/en/information-centre/statistics/
- Publisher: An Garda Siochana
- Status: official source confirmed
- Relevant content found: Garda statistics and information centre pages, with roads policing, operational and public statistics sections.
- Likely role: supporting public safety and policing context.
- Fit for MVP: useful for context and validation; not yet confirmed as the primary small-area scoring source.
- Notes: avoid mixing operational reports directly into area-level score until update cadence and geography are clear.

### 3. data.gov.ie

- URL: https://data.gov.ie/
- Publisher: Irish Government Open Data portal
- Status: portal confirmed
- Relevant content found: CKAN open data registry and API access.
- Likely role: dataset discovery, licensing checks, and possible public-sector datasets.
- Fit for MVP: useful as source registry. Search for the `Crime` tag returned no direct result in the checked page, so broader queries and publisher-specific discovery are needed.
- Notes: data.gov.ie provides CKAN API access, which should be used for repeatable dataset discovery.

### 4. Dublin City Council on data.gov.ie

- URL: https://data.gov.ie/organization/dublin-city-council
- Publisher: Dublin City Council
- Status: publisher confirmed
- Relevant content found: Dublin City Council publisher page with 162 datasets. Visible categories include environment, transport/infrastructure, government/participation, and other civic datasets.
- Likely role: environmental and civic context indicators.
- Fit for MVP: useful for Dublin-first non-crime indicators, such as infrastructure and public-realm context.
- Notes: candidate datasets should be selected by API search, then checked for CSV/GeoJSON availability.

### 5. Smart Dublin / Dublinked

- URL: https://data.smartdublin.ie/
- Publisher: Smart Dublin / Dublinked
- Status: portal confirmed
- Relevant content found: Dublin open data portal with categories including Public Health and Safety, Transport and Infrastructure, Population and Communities, and Recreation and Amenities.
- Likely role: Dublin-specific supporting indicators.
- Fit for MVP: high relevance for Dublin-first prototype.
- Notes: use as a source for public realm, transport, amenities, and other contextual signals where licensing permits.

### 6. Garda Station DCC

- URL: https://data.gov.ie/dataset/garda-station-dcc/resource/54c2e63b-8c9e-4b49-bf49-7d3a1ba499d4
- Publisher: Dublin City Council / Smart Dublin
- Status: dataset selected for baseline v1 context layer
- Format: GeoJSON
- License: Creative Commons Attribution 4.0
- Coverage: Dublin Metropolitan Region
- Likely role: supporting public-realm context signal.
- Notes: this should not be treated as a direct crime level. It can help describe nearby policing infrastructure and public safety context.

## Baseline v1 Scoring Plan

The first real-data track should remain conservative:

```text
baseline_v1_score =
  crime_rate_signal 60%
  + public_realm_context_signal 25%
  + data_confidence_signal 15%
```

User feedback remains outside the core baseline score until moderation, abuse controls, and outlier handling are proven.

Baseline v1 geography policy:

1. Exact area match.
2. Boundary intersection with overlap percentage.
3. Parent geography estimate with reduced confidence.
4. No score if the match is too weak.

The app currently displays Dublin postal districts, while official crime data may be published by Garda administrative geography. Any estimated join must be shown as an estimate.

## Baseline v0 Scoring Plan

The first non-prototype score should remain conservative and explainable:

```text
baseline_v0_score =
  official_crime_signal 60%
  + user_feedback_signal 0%
  + public_realm_context_signal 40%
```

For the first public-data pass, user feedback remains 0% until the feedback system and moderation flow are live.

Suggested signal examples:

- official crime signal: recorded crime counts/rates by relevant geography, once mapped to app areas.
- public realm context signal: transport access, public amenities, lighting/public infrastructure proxies, and active public spaces.
- confidence: derived from source count, recency, geographic match quality, and sample size.

## Import Rules

1. Prefer machine-readable APIs or CSV/GeoJSON resources over HTML scraping.
2. Store every imported source in `data_sources`.
3. Preserve source URL, publisher, license, coverage, and last imported date.
4. Keep raw imports separate from derived area scores.
5. Never use sensitive demographic categories as direct risk indicators.
6. Do not publish a high-risk score unless it is supported by more than one signal or a high-confidence official source.

## Open Questions

1. Which CSO/PxStat table IDs provide the best crime counts by Garda administrative area?
2. Can Garda statistics be joined reliably to small areas, or only used as high-level context?
3. Which Dublin City Council / Smart Dublin datasets have stable GeoJSON or CSV URLs?
4. What license applies to each selected dataset?
5. What boundary source should be used for Garda area to postal district overlap?
6. Should `baseline_v1` cover Dublin first, or all counties at a coarse level?
