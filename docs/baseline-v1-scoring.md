# Baseline v1 Scoring Plan

Baseline v1 is the first real-data scoring track. It runs beside the existing MVP scores until source coverage, geography joins, and legal notes are reviewed.

## Goal

Create an explainable safety score for each supported area:

```text
baseline_v1_score =
  crime_rate_signal * 0.60
  + public_realm_context_signal * 0.25
  + data_confidence_signal * 0.15
```

The score remains a public information reference. It is not an official safety determination, emergency recommendation, or personal security advice.

## Signal Definitions

### Crime Rate Signal

Primary source target: CSO Recorded Crime through CSO/PxStat.

Required fields:

- reporting period, preferably latest 4 completed quarters
- offence group or selected offence category
- Garda administrative geography
- count or rate
- extraction date

The raw count should be converted to a normalized 0-100 signal, where higher is safer. The first production version should prefer rates or relative indexes over raw counts.

### Public Realm Context Signal

Candidate sources:

- Smart Dublin / Dublin City Council open datasets
- Garda station locations
- public transport access proxies
- public facilities and amenities
- lighting or public realm proxies when available

This signal should not dominate the score. It provides context when official crime data is available only at a broader geography.

### Data Confidence Signal

Confidence is based on:

- source authority
- source recency
- geographic match quality
- number of independent indicators
- whether the value is measured, estimated, or carried forward

Suggested mapping:

```text
0-39   Low confidence
40-69  Medium confidence
70-100 High confidence
```

## Geography Rules

The app currently displays Dublin postal districts. Official crime data may be published by Garda administrative geography instead.

Use this order:

1. Exact area match.
2. Intersecting boundary with overlap percentage.
3. Parent geography estimate with low confidence.
4. No score if the match is too weak.

Never present an estimated parent-geography join as an exact postal-district result.

## User Feedback

User feedback is not part of the baseline v1 core score.

It stays in a separate moderation and crowd signal flow until:

- enough feedback exists per area
- outlier handling is tested
- abuse controls are active
- the UI can explain how much feedback changed the score

## Output Files

```text
data/raw/cso/recorded-crime-table-candidates.json
data/processed/area-crime-signals.json
data/seed/baseline-v1-source-registry.json
data/seed/baseline-v1-inputs.json
data/seed/areas.baseline-v1.generated.json
data/processed/baseline-v1-readme.md
```

## CSO Import Step

Register the current CSO Recorded Crime candidate tables:

```bash
npm run data:cso:import
```

This writes:

- `data/raw/cso/recorded-crime-table-candidates.json`
- `data/processed/area-crime-signals.json`

To attempt a live PxStat fetch and dimension summary:

```bash
npm run data:cso:import -- --refresh
```

The initial live review checks `CJA07`, `CJQ01`, `CJQ05`, `CJQ06`, `CJQ07`, and `CJQ08`, because CSO Recorded Crime release data pages reference these PxStat tables.

The first live metadata review is documented in:

```text
docs/cso-pxstat-live-metadata-review.md
```

Result: `CJQ06` is selected as the best current primary candidate for the first area-level `crime_rate_signal`, because it has Quarter, Garda Division, and Type of Offence dimensions. It still requires Garda Division to app-area mapping and rate normalization before use. `CJA07`, `CJQ05`, and `CJQ08` are supporting/context candidates. `CJQ01` and `CJQ07` should not be used for broad area scoring.

Process CJQ06:

```bash
npm run data:cso:cjq06:process
```

Refresh live CJQ06 and process:

```bash
npm run data:cso:cjq06:process -- --refresh
```

This writes:

- `data/raw/cso/cjq06.json`
- `data/processed/cjq06-division-crime-signals.json`
- `data/processed/area-crime-signals.json`

The current processor creates provisional relative incident signals only. It is not population-adjusted and relies on `data/seed/garda-division-area-map.v1.json`, a manual low-confidence Garda Division to postal-district mapping.

Prepare denominator and geography crosswalk contracts:

```bash
npm run data:denominators:import
npm run data:geo:crosswalk
```

This writes:

- `data/processed/area-denominators.json`
- `data/processed/geography-crosswalk.json`

Current denominator decision: use CSO Census 2022 Small Area Population Statistics as the primary resident-population source. Current crosswalk decision: use Garda Administration Boundaries as the preferred boundary source, with CSO Census 2011 Garda District boundary files as a historic fallback.

## Current Status

The current v1 generator is a scaffold. It creates a traceable preview output, but does not yet claim to use imported official crime counts.

Next production steps:

1. Replace manual Garda Division to postal-district mapping with reviewed boundary overlap.
2. Add population, daytime activity, or another denominator for rate normalization.
3. Decide final offence-group weights and explain them in the UI/API.
4. Replace placeholder baseline values only after confidence and caveats are visible.
5. Review licensing and attribution for every source.
