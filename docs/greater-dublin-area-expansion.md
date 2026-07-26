# Greater Dublin Area Expansion Plan

This plan defines the next coverage expansion after the Dublin-first MVP. It is
intentionally a planning and gating document, not an instruction to immediately
paint all of Ireland with low-confidence scores.

## Scope

Use the statutory Greater Dublin Area definition as the primary scope:

- Dublin City
- Fingal
- South Dublin
- Dun Laoghaire-Rathdown
- Kildare
- Meath
- Wicklow

Source note: the Dublin Transport Authority Act 2008 defines the Greater Dublin
Area as Dublin city, South Dublin, Fingal, Dun Laoghaire-Rathdown, Kildare,
Wicklow, and Meath:

```text
https://www.irishstatutebook.ie/eli/2008/act/15/section/3
```

Louth is not part of the strict GDA scope. It should be treated as a later
commuter-belt expansion candidate after the GDA workflow is proven.

## Expansion Principle

Do not fill gaps just to make the map look complete. Each new area must carry a
clear readiness status:

- `display_ready`: boundary can be displayed as a prototype region.
- `denominator_ready`: resident population has been joined by Small Area or
  other reviewed geography.
- `crime_signal_ready`: official CSO/Garda aggregate can be mapped to the area.
- `score_calibration_ready`: candidate crime-rate signal may affect the current
  prototype score.
- `v1_review_ready`: area has enough evidence for manual v1 review.

If an area is only `display_ready`, it can appear as an unscored or baseline-only
area with clear explanation. It must not be shown as production-grade.

## Recommended Display Geography

Use a mixed hierarchy instead of forcing street-level precision:

1. Existing Dublin postal districts and selected Eircode routing keys stay as the
   Dublin core display layer.
2. Dublin outer local authority areas should use reviewed Eircode routing keys,
   CSO Built Up Areas, or Local Electoral Areas where postal districts are not
   the right user-facing unit.
3. Kildare, Meath, and Wicklow should first use CSO Built Up Areas for major
   towns, with county/rural fallback bands shown only as low-resolution
   prototype coverage.
4. Later iterations can move from Built Up Area to Electoral Division or Small
   Area clusters if enough data quality, explanation, and UX support exists.

CSO notes that Census 2022 Built Up Areas are a statistical geography generated
from clusters of urban development and aligned to Small Areas, which makes them
a better first town-level unit than hand-drawn polygons:

```text
https://www.cso.ie/en/census/census2022/census2022urbanboundariesandbuiltupareas/
```

## Candidate Area Queue

Phase 1 keeps the expansion close to Dublin and high-user-interest commuter
areas:

| County / LA | Candidate areas | Suggested unit | Initial status |
| --- | --- | --- | --- |
| Fingal | Swords, Malahide, Portmarnock, Balbriggan, Skerries, Rush, Lusk | Eircode routing key or BUA | source review |
| South Dublin | Tallaght, Clondalkin, Lucan fringe, Rathcoole, Saggart | Eircode routing key or BUA | source review |
| Dun Laoghaire-Rathdown | Dun Laoghaire, Blackrock, Dundrum, Stillorgan, Sandyford, Shankill | Eircode routing key or BUA | source review |
| Kildare | Naas, Maynooth, Leixlip, Celbridge, Newbridge, Kildare town, Kilcock, Athy | BUA first | source review |
| Meath | Navan, Ashbourne, Ratoath, Dunboyne, Trim, Kells, Laytown-Bettystown | BUA first | source review |
| Wicklow | Bray, Greystones, Wicklow town, Arklow, Blessington, Enniskerry | BUA first | source review |

Phase 2 can add rural or lower-density GDA coverage by county/LEA bands if users
need broad coverage. These bands should use softer styling and stronger caveats
than town-level areas.

Phase 3 candidate outside strict GDA:

- Louth: Drogheda, Dundalk, Ardee, commuter settlements.

## Boundary Sources

Primary candidates:

- CSO/Tailte Census 2022 Small Areas and SAPS boundary files for population
  denominator joins.
- CSO Built Up Areas for town-level display units.
- CSO Electoral Divisions or Local Electoral Areas for fallback administrative
  units.
- Garda Administration Boundaries for official crime geography overlap.

Selected first display source:

- CSO Urban Areas - National Statistical Boundaries - 2022 - Generalised 20m
- Local cache: `data/raw/boundaries/gda-display-boundaries.geojson`
- Selection manifest: `data/processed/gda-display-boundary-selection.json`
- Selected feature cache: `data/processed/gda-display-boundaries.selected.geojson`
- Current result: 9 of 13 GDA candidates have complete Urban Area matches; 4
  Dublin-suburb candidates need fallback boundaries because they are absorbed
  into the larger Dublin city and suburbs Built Up Area.

Current source notes:

- CSO SAPS 2022 provides statistics from State down to Small Areas and links to
  Tailte Eireann boundary downloads:

```text
https://www.cso.ie/en/census/census2022/census2022smallareapopulationstatistics/
```

- Garda Administration Boundaries include Region, Division, District,
  Sub-District, Townlands, and Small Area boundaries, and were updated in 2026:

```text
https://www.arcgis.com/home/item.html?id=647d12feb1444d63bb24f672ff6d9ffa
```

## Population Denominator Plan

Reuse the existing denominator pipeline:

1. Cache or refresh Census 2022 Small Area population data.
2. Cache boundary features for the expanded GDA bbox.
3. Intersect candidate display areas with Small Areas.
4. Apportion resident population by overlap ratio.
5. Block score calibration if display overlap is below threshold or population
   is too small.

The current v1 readiness policy should continue to apply:

- minimum denominator population: 10,000
- minimum display overlap: 80%
- minimum source overlap: 5%
- candidate crime-rate signal remains non-production until review

Current denominator/overlap prep result:

- Script: `scripts/build-gda-denominators-and-overlaps.mjs`
- Command: `npm run coverage:gda:overlaps`
- Prep manifest: `data/processed/gda-denominator-overlap-prep.json`
- WGS84 display areas: `data/processed/gda-display-areas.wgs84.geojson`
- Small Area overlaps: `data/processed/gda-small-area-display-overlaps.json`
- Garda Division overlaps:
  `data/processed/gda-garda-division-display-overlaps.json`
- Population denominators: `data/processed/gda-area-denominators.json`
- Result: 13 GDA candidates, 13 computed display areas, 4 fallback proxy
  display areas, 0 fallback-blocked candidates, 7,208 cached Small Area
  features, 10 cached Garda Division features, 13 review-ready population
  denominators, and 13 review-ready Garda overlap rows.

## Garda / CSO Crime Signal Plan

The GDA expansion should not invent road-level cases. It should continue using
official aggregate records:

1. Use CSO CJQ06 as the first candidate official crime table.
2. Map CJQ06 Garda Division values through the reviewed old-to-new Garda
   division mapping.
3. Intersect current Garda 2025 divisions with each display area.
4. Apportion division-level offence counts by boundary overlap.
5. Compute candidate per-1,000-resident rates only when denominator and overlap
   gates pass.
6. Show alert markers for aggregate risk hotspots; clicking markers should show
   official offence groups, period, source geography, and caveats.

Current CJQ06 score-prep result:

- Script: `scripts/build-gda-cjq06-score-prep.mjs`
- Command: `npm run coverage:gda:score-prep`
- Prep manifest: `data/processed/gda-cjq06-score-prep.json`
- Area signals: `data/processed/gda-cjq06-area-crime-signals.json`
- Readiness rows: `data/processed/gda-scoring-readiness.json`
- Score prep rows: `data/processed/gda-score-prep.json`
- Score explanations: `data/processed/gda-score-explanations.json`
- Garda mapping review: `data/processed/gda-garda-mapping-review.json`
- Result: 13 GDA candidates, 13 CJQ06 candidate signals, 11
  score-prep-ready rows, 0 old/new Garda mapping review blockers, and 0
  fallback-boundary blockers.
- Publication status: 13 GDA prototype areas are map-published for review; 11
  are score-prep-ready and 2 are blocked context areas.

## Implementation Steps

1. GDA expansion queue and audit plan: done.
2. GDA display boundary source selection and cache: done.
3. GDA Small Area and Garda boundary bbox cache expansion: done.
4. GDA denominator, Small Area overlap, and Garda overlap rebuild: done.
5. GDA CJQ06 candidate signals, readiness, scores, and explanations: done.
6. GDA map publication after QA and UI labels: done.

Before step 6, QA must confirm:

- no same-layer overlaps
- low-coverage areas are blocked from score calibration
- every visible area has a source/caveat
- alerts remain aggregate and non-street-level
- Web UI labels distinguish Dublin core, GDA town-level prototype, GDA
  low-resolution fallback, and not covered

## Acceptance Criteria

The GDA expansion can move from plan to data import when:

- Candidate area list is reviewed.
- Boundary source licence and attribution are documented.
- Small Area population overlap can run for the expanded bbox.
- Garda 2025 overlap can run for the expanded bbox.
- CJQ06 old-to-new Garda mapping blockers are explicit.
- API responses preserve the current `/api/v1` contract.
- Non-ready areas do not receive production-looking scores.

## Recommended Next Build Item

Build step 6/6: publish the GDA map layer after QA and UI labels. Blocked GDA
candidates must remain visibly non-production and must not receive
production-looking scores.

Step 6 result:

- Script: `scripts/publish-gda-map-layer.mjs`
- Command: `npm run coverage:gda:publish`
- QA manifest: `data/processed/gda-map-publication-qa.json`
- Runtime layer: `data/runtime/areas.current.json`
- Published map features: 9 GDA prototype display areas
- Score-ready GDA features: 3
- Muted blocked GDA context features: 2
- Fallback proxy candidates published as non-production prototypes: 4
- Production status: all GDA features remain `gda_prototype_not_production`

Recommended next work after acceptance testing:

1. User acceptance testing of the complete 13-area GDA prototype layer.
2. Review whether Tallaght and Dundrum / Sandyford need better fallback
   boundaries because their display overlap remains below threshold.
3. Decide whether GDA candidate-score-ready areas should influence public
   colors more strongly or remain review-only.

## GDA Data Admission Hardening

Current mainline:

1. Audit GDA blocked reasons: done.
2. Import or prepare fallback display boundaries: done.
3. Rebuild GDA denominator and overlap: done.
4. Review old CJQ06 to Garda 2025 mappings: done.
5. Recalculate GDA readiness and publish updated layer: done.

Step 1 result:

- Script: `scripts/audit-gda-blockers.mjs`
- Command: `npm run coverage:gda:blockers`
- Output: `data/processed/gda-blocker-audit.json`
- Result: 13 GDA candidates, 11 score-ready, 2 blocked, 0 fallback-boundary
  blockers, and 0 old/new Garda mapping review blockers.
- Next action queue:
  - final publication gate: Tallaght, Clondalkin, Dun Laoghaire / Blackrock,
    Dundrum / Sandyford
  - overlap review: Tallaght and Dundrum / Sandyford remain below the current
    display-overlap threshold

Step 2 result:

- Script: `scripts/prepare-gda-fallback-boundaries.mjs`
- Command: `npm run coverage:gda:fallback-boundaries`
- Manifest: `data/processed/gda-fallback-boundary-prep.json`
- Boundary cache: `data/processed/gda-fallback-display-boundaries.geojson`
- Result: 4 fallback display boundaries prepared from 7 reviewed Dublin
  postcode/routing-key components.
- Fallback mapping:
  - Tallaght: Dublin 24
  - Clondalkin: Dublin 22
  - Dun Laoghaire / Blackrock: A94 + A96
  - Dundrum / Sandyford: Dublin 14 + Dublin 16 + Dublin 18
- Publication status: denominator and overlap are rebuilt; fallback proxy areas
  are now map-published as non-production prototype features after the final
  gate.

Step 3 result:

- Script: `scripts/build-gda-denominators-and-overlaps.mjs`
- Command: `npm run coverage:gda:overlaps`
- Outputs:
  - `data/processed/gda-display-areas.wgs84.geojson`
  - `data/processed/gda-small-area-display-overlaps.json`
  - `data/processed/gda-garda-division-display-overlaps.json`
  - `data/processed/gda-area-denominators.json`
  - `data/processed/gda-denominator-overlap-prep.json`
- Result: all 13 GDA candidates now have denominator and Garda overlap rows.
- Fallback proxy result: 4 of the 13 rows use fallback postcode/routing-key
  proxy boundaries and remain non-production.
- Publication status: fallback proxy areas are now eligible for the final
  non-production publication gate.
- Next blocker state: 0 candidates are blocked by missing fallback boundaries;
  10 candidates require old CJQ06 to Garda 2025 mapping review.

Step 4 result:

- Script: `scripts/review-gda-garda-mappings.mjs`
- Command: `npm run coverage:gda:mapping-review`
- Review output: `data/processed/gda-garda-mapping-review.json`
- Score-prep consumer: `scripts/build-gda-cjq06-score-prep.mjs`
- Reviewed mappings:
  - DMR NORTH -> D.M.R. Northern
  - DMR SOUTH -> D.M.R. Southern
  - DMR WEST -> D.M.R. Western
  - DMR EAST -> D.M.R. Eastern
  - KILDARE / CARLOW -> Kildare county-component candidate signal
  - MEATH / WESTMEATH -> Meath county-component candidate signal
  - WEXFORD / WICKLOW -> Wicklow county-component candidate signal
- Result: all 13 GDA candidates have reviewed candidate mappings; 11 are
  score-prep-ready for review.
- Remaining blockers: 2 fallback proxy areas remain blocked by display-overlap
  threshold, not by missing fallback boundary or missing Garda mapping.
- Publication status: 13 GDA prototype areas are now published as
  non-production review features.

Step 5 result:

- Script: `scripts/publish-gda-map-layer.mjs`
- Command: `npm run coverage:gda:publish`
- QA output: `data/processed/gda-map-publication-qa.json`
- Runtime layer: `data/runtime/areas.current.json`
- Result: 13 GDA prototype areas are published as non-production review
  features.
- Review-ready areas: 11 of 13.
- Blocked context areas: 2 of 13, Tallaght and Dundrum / Sandyford, both
  blocked by display-overlap threshold.
- Fallback proxy publication: all 4 fallback proxy areas are now visible in the
  prototype map layer; they carry `fallback_proxy: true` and remain
  non-production.
- Final mainline status: 5 of 5 complete.
