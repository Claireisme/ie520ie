# CSO PxStat Live Metadata Review

Review date: 2026-07-24

Purpose: decide whether the first CSO Recorded Crime candidate tables can generate `crime_rate_signal` for Dublin postal-district areas.

## Sources Checked

- CSO Recorded Crime: https://www.cso.ie/en/statistics/crimeandjustice/recordedcrime/
- CSO Recorded Crime methodology: https://www.cso.ie/en/methods/crime/recordedcrime/
- CSO/PxStat data endpoint pattern: `https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/{TABLE}/JSON-stat/2.0/en`

Live metadata output is stored in:

```text
data/raw/cso/recorded-crime-table-candidates.json
```

Area signal status is stored in:

```text
data/processed/area-crime-signals.json
```

## Candidate Table Review

### CJA07

Live label: `Recorded crime incidents`

Updated: `2026-06-25T11:00:00.000Z`

Dimensions:

- `Statistic`: 1 category, `Recorded crime incidents`
- `Year`: 23 categories, from `2003`
- `Garda Station`: 564 categories
- `Type of Offence`: 14 categories

Decision: possible fine-geography context candidate.

Reason: CJA07 has the finest geography found so far, Garda Station, but it is annual rather than quarterly. It needs station-to-area mapping and population/rate normalization before it can support scoring. It may become useful for context or future finer-grained analysis.

### CJQ01

Live label: `Recorded crime incidents`

Updated: `2026-06-25T11:00:00Z`

Dimensions:

- `Statistic`: 1 category, `Recorded crime incidents`
- `Quarter`: 93 categories, from `2003Q1`
- `Type of Offence`: 89 categories

Decision: not sufficient for area signal.

Reason: CJQ01 has offence and quarter dimensions, but no geography dimension. It can support national offence/time context, but cannot generate a Dublin postal-district or Garda-area crime signal by itself.

### CJQ05

Live label: `Recorded crime incidents`

Updated: `2026-06-25T11:00:00.000Z`

Dimensions:

- `Statistic`: 1 category, `Recorded crime incidents`
- `Quarter`: 93 categories, from `2003Q1`
- `Garda Region`: 4 categories
- `Type of Offence`: 85 categories

Decision: parent-geography context candidate.

Reason: CJQ05 has offence, quarter, and Garda Region dimensions. Garda Region is too coarse for Dublin postal districts, so this should only be used as low-confidence parent context unless no finer source is available.

### CJQ06

Live label: `Recorded crime incidents`

Updated: `2026-06-25T11:00:00.000Z`

Dimensions:

- `Statistic`: 1 category, `Recorded crime incidents`
- `Quarter`: 92 categories, from `2003Q1`
- `Garda Division`: 28 categories
- `Type of Offence`: 85 categories

Decision: best current area-signal candidate.

Reason: CJQ06 has the three dimensions needed for a first official crime signal: time period, Garda Division geography, and offence type. It is not a direct postal-district match, so it still requires Garda Division to displayed-area mapping, rate normalization, and confidence caveats.

### CJQ07

Live label: `Recorded crime incidents of Fraud, Deception & Related offences directly reported to the Gardaí by members of the public`

Updated: `2026-06-25T11:00:00Z`

Dimensions:

- `Statistic`: 1 category, Fraud/Deception & Related offences
- `Quarter`: 11 categories, from `2023Q3`
- `Garda Region`: 5 categories, including Dublin Metropolitan Region, North Western Region, Eastern Region, Southern Region, and State

Decision: not sufficient for area signal.

Reason: CJQ07 has a Garda Region dimension, but it is limited to Fraud, Deception & Related offences and the geography is too coarse for Dublin postal districts. It may be useful as a caveat/context table, but not as the primary area crime signal.

### CJQ08

Live label: `Recorded crime incidents of Fraud, Deception & Related offences directly reported to the Gardaí by members of the public`

Updated: `2026-06-25T11:00:00.000Z`

Dimensions:

- `Statistic`: 1 category, Fraud/Deception & Related offences
- `Quarter`: 10 categories, from `2023Q3`
- `Garda Division`: 29 categories

Decision: fraud-context candidate.

Reason: CJQ08 has Garda Division geography, but it covers only Fraud, Deception & Related offences. Use it as a caveat/context table for fraud-specific notes, not as the broad area crime signal.

## Current Decision

`CJQ06` is selected as the best current primary CSO candidate for the first `crime_rate_signal`.

It is still not production-ready for scoring because Garda Division does not equal Dublin postal district. The next required step is a geography join and rate-normalization layer.

Current processed signal status:

```text
candidate_tables_reviewed_area_signal_candidate_found
```

## CJQ06 Processor

Initial processor command:

```bash
npm run data:cso:cjq06:process -- --refresh
```

Current processor status:

- reads live or cached `CJQ06`
- selects the latest 4 completed quarters, currently `2025Q1` through `2025Q4`
- selects broad offence groups suitable for a first public-safety signal
- excludes fraud, road/traffic, justice procedure, and miscellaneous groups from the broad signal
- computes Garda Division relative incident indexes
- maps current app areas to Garda Division using `data/seed/garda-division-area-map.v1.json`
- writes provisional area signals to `data/processed/area-crime-signals.json`

Current processor caveats:

- counts are not population-adjusted
- current app-area mapping is manual and low-confidence
- `crime_rate_signal` is a relative incident signal, not a final crime rate
- results must not replace MVP scores until boundary matching and rate normalization are implemented

If only Garda Region is available for a future source, it should be used as a low-confidence parent-geography estimate, not a precise area score.

## Product Rule

Do not replace MVP scores with CSO-derived values until:

1. Garda Division to app-area matching is boundary-reviewed.
2. Crime counts are normalized by population, daytime activity, or another documented denominator.
3. The UI shows geography and confidence caveats.
4. The scoring model documents offence-group weighting.
