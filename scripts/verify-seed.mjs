import fs from "node:fs";

const seedPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const placesPath = new URL("../data/seed/places.seed.json", import.meta.url);
const dataSourcesPath = new URL(
  "../data/seed/data-sources.seed.json",
  import.meta.url
);
const baselineInputPath = new URL(
  "../data/seed/baseline-v0-inputs.json",
  import.meta.url
);
const baselineV1RegistryPath = new URL(
  "../data/seed/baseline-v1-source-registry.json",
  import.meta.url
);
const baselineV1InputPath = new URL(
  "../data/seed/baseline-v1-inputs.json",
  import.meta.url
);
const csoCrimeCandidatesPath = new URL(
  "../data/raw/cso/recorded-crime-table-candidates.json",
  import.meta.url
);
const areaCrimeSignalsPath = new URL(
  "../data/processed/area-crime-signals.json",
  import.meta.url
);
const scoringReadinessPath = new URL(
  "../data/processed/scoring-readiness.json",
  import.meta.url
);
const scoreExplanationsPath = new URL(
  "../data/processed/score-explanations.json",
  import.meta.url
);
const mapCoverageQaPath = new URL(
  "../data/processed/map-coverage-qa.json",
  import.meta.url
);
const areaDenominatorsPath = new URL(
  "../data/processed/area-denominators.json",
  import.meta.url
);
const sapsPopulationSourceStatusPath = new URL(
  "../data/raw/cso/saps-population-source-status.json",
  import.meta.url
);
const sapsSmallAreaPopulationIndexPath = new URL(
  "../data/processed/saps-small-area-population-index.json",
  import.meta.url
);
const smallAreaDisplayOverlapsPath = new URL(
  "../data/processed/small-area-display-overlaps.json",
  import.meta.url
);
const gardaDivisionDisplayOverlapsPath = new URL(
  "../data/processed/garda-division-display-overlaps.json",
  import.meta.url
);
const gardaDivisionCodeSystemReviewPath = new URL(
  "../data/processed/garda-division-code-system-review.json",
  import.meta.url
);
const boundaryResourceStatusPath = new URL(
  "../data/raw/boundaries/boundary-resource-status.json",
  import.meta.url
);
const gdaDisplayBoundariesPath = new URL(
  "../data/raw/boundaries/gda-display-boundaries.geojson",
  import.meta.url
);
const gdaDisplayBoundarySelectionPath = new URL(
  "../data/processed/gda-display-boundary-selection.json",
  import.meta.url
);
const gdaDisplayBoundariesSelectedPath = new URL(
  "../data/processed/gda-display-boundaries.selected.geojson",
  import.meta.url
);
const gdaBoundaryBboxPrepPath = new URL(
  "../data/processed/gda-boundary-bbox-prep.json",
  import.meta.url
);
const gdaSmallAreaBboxPath = new URL(
  "../data/raw/boundaries/small-area-2022-gda-bbox.geojson",
  import.meta.url
);
const gdaGardaDivisionBboxPath = new URL(
  "../data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson",
  import.meta.url
);
const gdaDisplayAreasWgs84Path = new URL(
  "../data/processed/gda-display-areas.wgs84.geojson",
  import.meta.url
);
const gdaSmallAreaDisplayOverlapsPath = new URL(
  "../data/processed/gda-small-area-display-overlaps.json",
  import.meta.url
);
const gdaGardaDivisionDisplayOverlapsPath = new URL(
  "../data/processed/gda-garda-division-display-overlaps.json",
  import.meta.url
);
const gdaAreaDenominatorsPath = new URL(
  "../data/processed/gda-area-denominators.json",
  import.meta.url
);
const gdaDenominatorOverlapPrepPath = new URL(
  "../data/processed/gda-denominator-overlap-prep.json",
  import.meta.url
);
const gdaGardaMappingReviewPath = new URL(
  "../data/processed/gda-garda-mapping-review.json",
  import.meta.url
);
const gdaCjq06AreaCrimeSignalsPath = new URL(
  "../data/processed/gda-cjq06-area-crime-signals.json",
  import.meta.url
);
const gdaScoringReadinessPath = new URL(
  "../data/processed/gda-scoring-readiness.json",
  import.meta.url
);
const gdaScorePrepPath = new URL(
  "../data/processed/gda-score-prep.json",
  import.meta.url
);
const gdaScoreExplanationsPath = new URL(
  "../data/processed/gda-score-explanations.json",
  import.meta.url
);
const gdaCjq06ScorePrepPath = new URL(
  "../data/processed/gda-cjq06-score-prep.json",
  import.meta.url
);
const gdaMapPublicationQaPath = new URL(
  "../data/processed/gda-map-publication-qa.json",
  import.meta.url
);
const gdaBlockerAuditPath = new URL(
  "../data/processed/gda-blocker-audit.json",
  import.meta.url
);
const gdaFallbackBoundaryPrepPath = new URL(
  "../data/processed/gda-fallback-boundary-prep.json",
  import.meta.url
);
const gdaFallbackDisplayBoundariesPath = new URL(
  "../data/processed/gda-fallback-display-boundaries.geojson",
  import.meta.url
);
const geographyCrosswalkPath = new URL(
  "../data/processed/geography-crosswalk.json",
  import.meta.url
);
const gardaDivisionAreaMapPath = new URL(
  "../data/seed/garda-division-area-map.v1.json",
  import.meta.url
);
const cjq06DivisionSignalsPath = new URL(
  "../data/processed/cjq06-division-crime-signals.json",
  import.meta.url
);
const scoringConfigPath = new URL(
  "../data/seed/scoring-config.json",
  import.meta.url
);
const apiClientsPath = new URL(
  "../data/seed/api-clients.seed.json",
  import.meta.url
);
const gdaExpansionCandidatesPath = new URL(
  "../data/seed/gda-expansion-candidates.json",
  import.meta.url
);
const gdaExpansionPlanPath = new URL(
  "../data/processed/gda-expansion-plan.json",
  import.meta.url
);
const geocodeCachePath = new URL(
  "../data/runtime/geocode-cache.json",
  import.meta.url
);
const currentAreasPath = new URL(
  "../data/runtime/areas.current.json",
  import.meta.url
);
const mapLayerVersionsPath = new URL(
  "../data/runtime/map-layer-versions.json",
  import.meta.url
);
const seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));
const places = JSON.parse(fs.readFileSync(placesPath, "utf8"));
const dataSources = JSON.parse(fs.readFileSync(dataSourcesPath, "utf8"));
const baseline = JSON.parse(fs.readFileSync(baselineInputPath, "utf8"));
const baselineV1Registry = JSON.parse(
  fs.readFileSync(baselineV1RegistryPath, "utf8")
);
const baselineV1 = JSON.parse(fs.readFileSync(baselineV1InputPath, "utf8"));
const csoCrimeCandidates = JSON.parse(
  fs.readFileSync(csoCrimeCandidatesPath, "utf8")
);
const areaCrimeSignals = JSON.parse(
  fs.readFileSync(areaCrimeSignalsPath, "utf8")
);
const scoringReadiness = JSON.parse(fs.readFileSync(scoringReadinessPath, "utf8"));
const scoreExplanations = JSON.parse(
  fs.readFileSync(scoreExplanationsPath, "utf8")
);
const mapCoverageQa = JSON.parse(fs.readFileSync(mapCoverageQaPath, "utf8"));
const areaDenominators = JSON.parse(
  fs.readFileSync(areaDenominatorsPath, "utf8")
);
const sapsPopulationSourceStatus = JSON.parse(
  fs.readFileSync(sapsPopulationSourceStatusPath, "utf8")
);
const sapsSmallAreaPopulationIndex = JSON.parse(
  fs.readFileSync(sapsSmallAreaPopulationIndexPath, "utf8")
);
const smallAreaDisplayOverlaps = JSON.parse(
  fs.readFileSync(smallAreaDisplayOverlapsPath, "utf8")
);
const gardaDivisionDisplayOverlaps = JSON.parse(
  fs.readFileSync(gardaDivisionDisplayOverlapsPath, "utf8")
);
const gardaDivisionCodeSystemReview = JSON.parse(
  fs.readFileSync(gardaDivisionCodeSystemReviewPath, "utf8")
);
const boundaryResourceStatus = JSON.parse(
  fs.readFileSync(boundaryResourceStatusPath, "utf8")
);
const gdaDisplayBoundaries = JSON.parse(
  fs.readFileSync(gdaDisplayBoundariesPath, "utf8")
);
const gdaDisplayBoundarySelection = JSON.parse(
  fs.readFileSync(gdaDisplayBoundarySelectionPath, "utf8")
);
const gdaDisplayBoundariesSelected = JSON.parse(
  fs.readFileSync(gdaDisplayBoundariesSelectedPath, "utf8")
);
const gdaBoundaryBboxPrep = JSON.parse(
  fs.readFileSync(gdaBoundaryBboxPrepPath, "utf8")
);
const gdaSmallAreaBbox = JSON.parse(fs.readFileSync(gdaSmallAreaBboxPath, "utf8"));
const gdaGardaDivisionBbox = JSON.parse(
  fs.readFileSync(gdaGardaDivisionBboxPath, "utf8")
);
const gdaDisplayAreasWgs84 = JSON.parse(
  fs.readFileSync(gdaDisplayAreasWgs84Path, "utf8")
);
const gdaSmallAreaDisplayOverlaps = JSON.parse(
  fs.readFileSync(gdaSmallAreaDisplayOverlapsPath, "utf8")
);
const gdaGardaDivisionDisplayOverlaps = JSON.parse(
  fs.readFileSync(gdaGardaDivisionDisplayOverlapsPath, "utf8")
);
const gdaAreaDenominators = JSON.parse(
  fs.readFileSync(gdaAreaDenominatorsPath, "utf8")
);
const gdaDenominatorOverlapPrep = JSON.parse(
  fs.readFileSync(gdaDenominatorOverlapPrepPath, "utf8")
);
const gdaGardaMappingReview = JSON.parse(
  fs.readFileSync(gdaGardaMappingReviewPath, "utf8")
);
const gdaCjq06AreaCrimeSignals = JSON.parse(
  fs.readFileSync(gdaCjq06AreaCrimeSignalsPath, "utf8")
);
const gdaScoringReadiness = JSON.parse(
  fs.readFileSync(gdaScoringReadinessPath, "utf8")
);
const gdaScorePrep = JSON.parse(fs.readFileSync(gdaScorePrepPath, "utf8"));
const gdaScoreExplanations = JSON.parse(
  fs.readFileSync(gdaScoreExplanationsPath, "utf8")
);
const gdaCjq06ScorePrep = JSON.parse(
  fs.readFileSync(gdaCjq06ScorePrepPath, "utf8")
);
const gdaMapPublicationQa = JSON.parse(
  fs.readFileSync(gdaMapPublicationQaPath, "utf8")
);
const gdaBlockerAudit = JSON.parse(fs.readFileSync(gdaBlockerAuditPath, "utf8"));
const gdaFallbackBoundaryPrep = JSON.parse(
  fs.readFileSync(gdaFallbackBoundaryPrepPath, "utf8")
);
const gdaFallbackDisplayBoundaries = JSON.parse(
  fs.readFileSync(gdaFallbackDisplayBoundariesPath, "utf8")
);
const geographyCrosswalk = JSON.parse(
  fs.readFileSync(geographyCrosswalkPath, "utf8")
);
const gardaDivisionAreaMap = JSON.parse(
  fs.readFileSync(gardaDivisionAreaMapPath, "utf8")
);
const cjq06DivisionSignals = JSON.parse(
  fs.readFileSync(cjq06DivisionSignalsPath, "utf8")
);
const scoringConfig = JSON.parse(fs.readFileSync(scoringConfigPath, "utf8"));
const apiClients = JSON.parse(fs.readFileSync(apiClientsPath, "utf8"));
const gdaExpansionCandidates = JSON.parse(
  fs.readFileSync(gdaExpansionCandidatesPath, "utf8")
);
const gdaExpansionPlan = JSON.parse(fs.readFileSync(gdaExpansionPlanPath, "utf8"));
const geocodeCache = JSON.parse(fs.readFileSync(geocodeCachePath, "utf8"));
const currentAreas = JSON.parse(fs.readFileSync(currentAreasPath, "utf8"));
const mapLayerVersions = JSON.parse(
  fs.readFileSync(mapLayerVersionsPath, "utf8")
);

const requiredProperties = [
  "id",
  "name",
  "type",
  "score",
  "confidence",
  "updated_at",
  "sources"
];

if (seed.type !== "FeatureCollection" || !Array.isArray(seed.features)) {
  throw new Error("Seed must be a GeoJSON FeatureCollection.");
}

for (const feature of seed.features) {
  if (feature.type !== "Feature") {
    throw new Error("Each seed entry must be a GeoJSON Feature.");
  }

  if (
    feature.geometry?.type !== "Polygon" &&
    feature.geometry?.type !== "MultiPolygon"
  ) {
    throw new Error(
      `Area ${feature.properties?.id ?? "unknown"} must be a Polygon or MultiPolygon.`
    );
  }

  for (const property of requiredProperties) {
    if (!(property in feature.properties)) {
      throw new Error(`Area is missing required property: ${property}`);
    }
  }

  if (feature.properties.score < 0 || feature.properties.score > 100) {
    throw new Error(`Area ${feature.properties.id} has an invalid score.`);
  }

  if (
    feature.properties.confidence < 0 ||
    feature.properties.confidence > 1
  ) {
    throw new Error(`Area ${feature.properties.id} has an invalid confidence.`);
  }
}

assertArray(places, "Places seed");
assertArray(dataSources, "Data sources seed");
assertArray(baseline.areas, "Baseline areas");
assertArray(baselineV1Registry.sources, "Baseline v1 sources");
assertArray(baselineV1.areas, "Baseline v1 areas");
assertArray(csoCrimeCandidates.candidate_tables, "CSO crime candidate tables");
assertArray(areaCrimeSignals.areas, "Area crime signals");
assertArray(scoringReadiness.areas, "Scoring readiness rows");
assertArray(scoreExplanations.areas, "Score explanation rows");
assertArray(mapCoverageQa.low_coverage_areas, "Map coverage QA low-coverage rows");
assertArray(mapCoverageQa.overlapping_pairs, "Map coverage QA overlap rows");
assertArray(mapCoverageQa.internal_gap_hints, "Map coverage QA gap hints");
assertArray(areaDenominators.areas, "Area denominators");
assertArray(sapsPopulationSourceStatus.candidates, "SAPS population source candidates");
assertArray(sapsSmallAreaPopulationIndex.small_areas, "SAPS small area population rows");
assertArray(smallAreaDisplayOverlaps.areas, "Small Area display overlap rows");
assertArray(gardaDivisionDisplayOverlaps.areas, "Garda Division display overlap rows");
assertArray(
  gardaDivisionCodeSystemReview.old_to_new_candidate_mappings,
  "Garda Division code-system mapping rows"
);
assertArray(
  gardaDivisionCodeSystemReview.display_area_review,
  "Garda Division display-area review rows"
);
assertArray(boundaryResourceStatus.resources, "Boundary resource status rows");
assertArray(geographyCrosswalk.rows, "Geography crosswalk rows");
assertArray(gardaDivisionAreaMap.areas, "Garda division area map");
assertArray(cjq06DivisionSignals.divisions, "CJQ06 division signals");
assertArray(currentAreas.features, "Current area features");
assertArray(mapLayerVersions, "Map layer versions");
assertArray(apiClients, "API clients");
assertArray(gdaExpansionCandidates.candidate_areas, "GDA expansion candidates");
assertArray(gdaExpansionPlan.candidate_areas, "GDA expansion plan candidates");
assertArray(gdaDisplayBoundaries.features, "GDA raw display boundary features");
assertArray(
  gdaDisplayBoundarySelection.candidate_selections,
  "GDA display boundary selections"
);
assertArray(
  gdaDisplayBoundariesSelected.features,
  "GDA selected display boundary features"
);
assertArray(gdaSmallAreaBbox.features, "GDA Small Area bbox features");
assertArray(gdaGardaDivisionBbox.features, "GDA Garda Division bbox features");
assertArray(gdaDisplayAreasWgs84.features, "GDA WGS84 display area features");
assertArray(gdaSmallAreaDisplayOverlaps.areas, "GDA Small Area display overlap rows");
assertArray(
  gdaGardaDivisionDisplayOverlaps.areas,
  "GDA Garda Division display overlap rows"
);
assertArray(gdaAreaDenominators.areas, "GDA area denominator rows");
assertArray(gdaGardaMappingReview.reviewed_mappings, "GDA Garda mapping review rows");
assertArray(gdaGardaMappingReview.area_review, "GDA Garda mapping area review rows");
assertArray(gdaCjq06AreaCrimeSignals.areas, "GDA CJQ06 area crime signal rows");
assertArray(gdaScoringReadiness.areas, "GDA scoring readiness rows");
assertArray(gdaScorePrep.areas, "GDA score prep rows");
assertArray(gdaScoreExplanations.areas, "GDA score explanation rows");
assertArray(gdaBlockerAudit.areas, "GDA blocker audit rows");
assertArray(gdaBlockerAudit.next_action_queue, "GDA blocker audit action queue");
assertArray(
  gdaFallbackDisplayBoundaries.features,
  "GDA fallback display boundary features"
);
assertArray(geocodeCache, "Geocode cache");

for (const signal of areaCrimeSignals.areas) {
  if (!signal.official_alert_detail) {
    throw new Error(`Area crime signal ${signal.area_id} is missing official_alert_detail.`);
  }

  if (signal.official_alert_detail.status === "active") {
    assertArray(
      signal.official_alert_detail.trigger_reasons,
      `Official alert trigger reasons for ${signal.area_id}`
    );
    assertArray(
      signal.official_alert_detail.records,
      `Official alert records for ${signal.area_id}`
    );

    if (!signal.official_alert_detail.metrics) {
      throw new Error(`Official alert ${signal.area_id} is missing metrics.`);
    }
  }
}

for (const place of places) {
  for (const property of ["query", "label", "lat", "lon", "source"]) {
    if (!(property in place)) {
      throw new Error(`Place is missing required property: ${property}`);
    }
  }

  if (place.lat < -90 || place.lat > 90 || place.lon < -180 || place.lon > 180) {
    throw new Error(`Place ${place.label} has invalid coordinates.`);
  }
}

for (const source of dataSources) {
  for (const property of ["id", "name", "url", "license", "coverage", "notes"]) {
    if (!(property in source)) {
      throw new Error(`Data source is missing required property: ${property}`);
    }
  }
}

for (const area of baseline.areas) {
  for (const property of [
    "area_id",
    "official_crime_signal",
    "public_realm_context_signal",
    "confidence"
  ]) {
    if (!(property in area)) {
      throw new Error(`Baseline area is missing required property: ${property}`);
    }
  }

  for (const property of [
    "official_crime_signal",
    "public_realm_context_signal"
  ]) {
    if (area[property] < 0 || area[property] > 100) {
      throw new Error(`Baseline ${area.area_id} has invalid ${property}.`);
    }
  }
}

for (const source of baselineV1Registry.sources) {
  for (const property of [
    "id",
    "name",
    "publisher",
    "role",
    "url",
    "license",
    "coverage",
    "status"
  ]) {
    if (!(property in source)) {
      throw new Error(`Baseline v1 source is missing required property: ${property}`);
    }
  }
}

for (const area of baselineV1.areas) {
  for (const property of [
    "area_id",
    "signal_status",
    "geography_match_quality",
    "crime_rate_signal",
    "public_realm_context_signal",
    "data_confidence_signal",
    "confidence",
    "source_ids"
  ]) {
    if (!(property in area)) {
      throw new Error(`Baseline v1 area is missing required property: ${property}`);
    }
  }

  for (const property of [
    "crime_rate_signal",
    "public_realm_context_signal",
    "data_confidence_signal"
  ]) {
    if (area[property] < 0 || area[property] > 100) {
      throw new Error(`Baseline v1 ${area.area_id} has invalid ${property}.`);
    }
  }
}

for (const table of csoCrimeCandidates.candidate_tables) {
  for (const property of [
    "table_id",
    "title",
    "endpoint",
    "status",
    "import_status"
  ]) {
    if (!(property in table)) {
      throw new Error(`CSO crime candidate is missing required property: ${property}`);
    }
  }
}

for (const area of areaCrimeSignals.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "display_geography",
    "geography_match_quality",
    "crime_rate_signal",
    "confidence",
    "status",
    "top_offence_groups"
  ]) {
    if (!(property in area)) {
      throw new Error(`Area crime signal is missing required property: ${property}`);
    }
  }

  if (area.confidence < 0 || area.confidence > 1) {
    throw new Error(`Area crime signal ${area.area_id} has invalid confidence.`);
  }

  if (!Array.isArray(area.top_offence_groups)) {
    throw new Error(`Area crime signal ${area.area_id} has invalid top_offence_groups.`);
  }

  if (
    area.crime_rate_signal !== null &&
    (area.crime_rate_signal < 0 || area.crime_rate_signal > 100)
  ) {
    throw new Error(`Area crime signal ${area.area_id} has invalid crime_rate_signal.`);
  }
}

if (
  scoringReadiness.summary?.total_area_count !== areaCrimeSignals.areas.length ||
  scoringReadiness.summary?.eligible_candidate_calibration_count +
    scoringReadiness.summary?.blocked_area_count !==
    scoringReadiness.summary?.total_area_count ||
  scoringReadiness.summary?.v1_review_ready_count +
    scoringReadiness.summary?.candidate_calibration_only_count >
    scoringReadiness.summary?.eligible_candidate_calibration_count
) {
  throw new Error("Scoring readiness summary is unexpected.");
}

for (const area of scoringReadiness.areas) {
  for (const property of [
    "area_id",
    "status",
    "eligible_for_score_calibration",
    "eligible_for_v1_review",
    "v1_readiness_status",
    "v1_readiness_label",
    "production_ready",
    "blockers",
    "calibration_blockers",
    "v1_review_blockers",
    "status_label",
    "candidate_crime_rate_signal",
    "policy_applied"
  ]) {
    if (!(property in area)) {
      throw new Error(`Scoring readiness row is missing required property: ${property}`);
    }
  }

  if (area.production_ready !== false) {
    throw new Error(`Scoring readiness ${area.area_id} must not be production ready.`);
  }

  if (!Array.isArray(area.blockers)) {
    throw new Error(`Scoring readiness ${area.area_id} blockers must be an array.`);
  }

  if (!Array.isArray(area.calibration_blockers) || !Array.isArray(area.v1_review_blockers)) {
    throw new Error(`Scoring readiness ${area.area_id} v1 blockers must be arrays.`);
  }

  if (
    area.candidate_crime_rate_signal !== null &&
    (area.candidate_crime_rate_signal < 0 ||
      area.candidate_crime_rate_signal > 100)
  ) {
    throw new Error(
      `Scoring readiness ${area.area_id} has invalid candidate score signal.`
    );
  }
}

if (
  scoreExplanations.summary?.total_area_count !== seed.features.length ||
  scoreExplanations.summary?.candidate_crime_rate_used_count >
    scoreExplanations.summary?.total_area_count ||
  scoreExplanations.summary?.blocked_area_count >
    scoreExplanations.summary?.total_area_count ||
  scoreExplanations.summary?.v1_review_ready_count >
    scoreExplanations.summary?.total_area_count
) {
  throw new Error("Score explanation summary is unexpected.");
}

for (const explanation of scoreExplanations.areas) {
  for (const property of [
    "area_id",
    "current_score",
    "baseline_score",
    "total_delta_from_baseline",
    "production_ready",
    "score_version",
    "score_production_status",
    "eligible_for_v1_review",
    "v1_readiness_status",
    "v1_readiness_label",
    "v1_review_blockers",
    "used_user_feedback",
    "used_candidate_crime_rate",
    "blocked_data",
    "inputs",
    "summary_label"
  ]) {
    if (!(property in explanation)) {
      throw new Error(`Score explanation is missing required property: ${property}`);
    }
  }

  if (explanation.production_ready !== false) {
    throw new Error(`Score explanation ${explanation.area_id} must not be production ready.`);
  }

  if (!Array.isArray(explanation.blocked_data)) {
    throw new Error(`Score explanation ${explanation.area_id} blocked_data must be an array.`);
  }

  if (!Array.isArray(explanation.v1_review_blockers)) {
    throw new Error(`Score explanation ${explanation.area_id} v1_review_blockers must be an array.`);
  }

  if (!Array.isArray(explanation.inputs) || explanation.inputs.length === 0) {
    throw new Error(`Score explanation ${explanation.area_id} inputs must be populated.`);
  }
}

for (const area of areaDenominators.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "display_geography",
    "resident_population",
    "denominator_status",
    "source_ids",
    "confidence"
  ]) {
    if (!(property in area)) {
      throw new Error(`Area denominator is missing required property: ${property}`);
    }
  }

  if (
    area.resident_population !== null &&
    (!Number.isFinite(area.resident_population) || area.resident_population <= 0)
  ) {
    throw new Error(`Area denominator ${area.area_id} has invalid population.`);
  }
}

for (const area of smallAreaDisplayOverlaps.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "display_area_m2",
    "coverage_percent_of_display_area",
    "resident_population",
    "small_area_count",
    "status"
  ]) {
    if (!(property in area)) {
      throw new Error(`Small Area overlap row is missing required property: ${property}`);
    }
  }

  if (area.status !== "computed_from_saps_and_small_area_overlap") {
    throw new Error(`Small Area overlap ${area.area_id} was not computed.`);
  }

  if (area.resident_population <= 0 || area.small_area_count <= 0) {
    throw new Error(`Small Area overlap ${area.area_id} has invalid population coverage.`);
  }

  if (area.coverage_percent_of_display_area < 50) {
    throw new Error(`Small Area overlap ${area.area_id} has low display coverage.`);
  }
}

for (const area of gardaDivisionDisplayOverlaps.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "display_area_m2",
    "coverage_percent_of_display_area",
    "primary_garda_division_code_2025",
    "primary_garda_division_name_2025",
    "primary_overlap_percent_of_display_area",
    "source_geography_status",
    "status"
  ]) {
    if (!(property in area)) {
      throw new Error(`Garda Division overlap row is missing required property: ${property}`);
    }
  }

  if (area.status !== "computed_from_garda_2025_boundary_overlap") {
    throw new Error(`Garda Division overlap ${area.area_id} was not computed.`);
  }

  if (area.coverage_percent_of_display_area < 50) {
    throw new Error(`Garda Division overlap ${area.area_id} has low display coverage.`);
  }

  if (
    area.source_geography_status !==
    "garda_2025_operating_model_not_cjq06_code_system"
  ) {
    throw new Error(
      `Garda Division overlap ${area.area_id} has unexpected source geography status.`
    );
  }
}

if (
  gardaDivisionCodeSystemReview.summary?.cjq06_dmr_division_count !== 6 ||
  gardaDivisionCodeSystemReview.summary?.safe_display_area_candidate_rate_count +
    gardaDivisionCodeSystemReview.summary?.blocked_display_area_count !==
    gardaDivisionCodeSystemReview.display_area_review.length
) {
  throw new Error("Garda Division code-system review summary is unexpected.");
}

for (const mapping of gardaDivisionCodeSystemReview.old_to_new_candidate_mappings) {
  for (const property of [
    "cjq06_division_code",
    "cjq06_division_name",
    "candidate_garda_2025_code",
    "candidate_garda_2025_name",
    "name_match_quality",
    "mapping_status"
  ]) {
    if (!(property in mapping)) {
      throw new Error(`Garda Division code mapping is missing required property: ${property}`);
    }
  }
}

for (const review of gardaDivisionCodeSystemReview.display_area_review) {
  for (const property of [
    "area_id",
    "cjq06_division_code",
    "candidate_garda_2025_code",
    "primary_garda_2025_code",
    "review_status",
    "safe_for_candidate_rate"
  ]) {
    if (!(property in review)) {
      throw new Error(`Garda Division area review is missing required property: ${property}`);
    }
  }
}

const importedSapsCandidate = sapsPopulationSourceStatus.candidates.find(
  (candidate) => candidate.id === "cso_saps_2022_small_area_csv"
);

if (!importedSapsCandidate) {
  throw new Error("SAPS source status is missing the selected Small Area CSV source.");
}

if (importedSapsCandidate.probe_status !== "download_ready") {
  throw new Error("SAPS Small Area CSV source is not marked download_ready.");
}

if (sapsSmallAreaPopulationIndex.row_count !== 18919) {
  throw new Error("SAPS Small Area population index has an unexpected row count.");
}

if (sapsSmallAreaPopulationIndex.total_population !== 5149139) {
  throw new Error("SAPS Small Area population index has an unexpected total population.");
}

if (
  !sapsSmallAreaPopulationIndex.sanity_checks
    ?.small_area_total_matches_national_summary
) {
  throw new Error("SAPS Small Area total does not match the national summary row.");
}

for (const resource of boundaryResourceStatus.resources) {
  for (const property of [
    "id",
    "name",
    "publisher",
    "role",
    "url",
    "download_url",
    "license",
    "probe_status"
  ]) {
    if (!(property in resource)) {
      throw new Error(`Boundary resource status is missing required property: ${property}`);
    }
  }
}

for (const row of geographyCrosswalk.rows) {
  for (const property of [
    "area_id",
    "source_geography_id",
    "source_geography_name",
    "overlap_percent",
    "match_quality",
    "confidence",
    "status"
  ]) {
    if (!(property in row)) {
      throw new Error(`Geography crosswalk row is missing required property: ${property}`);
    }
  }

  if (
    row.overlap_percent !== null &&
    (row.overlap_percent < 0 || row.overlap_percent > 100)
  ) {
    throw new Error(`Geography crosswalk ${row.area_id} has invalid overlap.`);
  }
}

for (const area of gardaDivisionAreaMap.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "garda_division_code",
    "garda_division_name",
    "match_quality",
    "confidence"
  ]) {
    if (!(property in area)) {
      throw new Error(`Garda division area map is missing required property: ${property}`);
    }
  }

  if (area.confidence < 0 || area.confidence > 1) {
    throw new Error(`Garda division map ${area.area_id} has invalid confidence.`);
  }
}

for (const division of cjq06DivisionSignals.divisions) {
  for (const property of [
    "garda_division_code",
    "garda_division_name",
    "source_table_id",
    "source_period",
    "raw_incident_count",
    "weighted_incident_count",
    "relative_incident_index",
    "crime_rate_signal",
    "confidence",
    "status"
  ]) {
    if (!(property in division)) {
      throw new Error(`CJQ06 division signal is missing required property: ${property}`);
    }
  }

  if (division.crime_rate_signal < 0 || division.crime_rate_signal > 100) {
    throw new Error(
      `CJQ06 division ${division.garda_division_code} has invalid crime_rate_signal.`
    );
  }
}

for (const property of [
  "minApprovedFeedbackPerArea",
  "maxFeedbackShift",
  "approvedFeedbackWeight",
  "baselineWeight",
  "candidateCrimeSignalWeight",
  "candidateBaselineOrFeedbackWeight",
  "maxCandidateScoreShift",
  "outlierClampDistance"
]) {
  if (!(property in scoringConfig)) {
    throw new Error(`Scoring config is missing required property: ${property}`);
  }
}

for (const client of apiClients) {
  for (const property of [
    "id",
    "client_name",
    "client_type",
    "api_key_hash",
    "rate_limit_per_minute",
    "rate_limit_per_day",
    "status"
  ]) {
    if (!(property in client)) {
      throw new Error(`API client is missing required property: ${property}`);
    }
  }
}

if (gdaExpansionCandidates.version !== "gda_expansion_candidates_v1") {
  throw new Error("GDA expansion candidates have an invalid version.");
}

if (gdaExpansionPlan.version !== "gda_expansion_plan_v1") {
  throw new Error("GDA expansion plan has an invalid version.");
}

if (gdaExpansionPlan.expansion_status !== "planning_only_not_map_published") {
  throw new Error("GDA expansion plan must remain planning-only before import.");
}

if (gdaExpansionPlan.production_ready !== false) {
  throw new Error("GDA expansion plan must not be marked production-ready.");
}

if (
  gdaExpansionPlan.summary.candidate_area_count !==
  gdaExpansionCandidates.candidate_areas.length
) {
  throw new Error("GDA expansion plan candidate count does not match seed.");
}

const gdaStrictScope = new Set(
  gdaExpansionCandidates.scope.strict_counties_and_local_authorities
);

if (gdaStrictScope.has("Louth")) {
  throw new Error("Louth must remain outside strict GDA scope.");
}

for (const candidate of gdaExpansionPlan.candidate_areas) {
  for (const property of [
    "id",
    "name",
    "county_or_local_authority",
    "suggested_display_unit",
    "priority",
    "status",
    "production_ready",
    "gating_status",
    "required_next_gate",
    "blockers"
  ]) {
    if (!(property in candidate)) {
      throw new Error(`GDA expansion candidate is missing required property: ${property}`);
    }
  }

  if (!gdaStrictScope.has(candidate.county_or_local_authority)) {
    throw new Error(`GDA candidate ${candidate.id} is outside strict GDA scope.`);
  }

  if (candidate.production_ready !== false) {
    throw new Error(`GDA candidate ${candidate.id} must not be production-ready.`);
  }

  assertArray(candidate.blockers, `GDA candidate ${candidate.id} blockers`);
}

if (
  gdaDisplayBoundaries.type !== "FeatureCollection" ||
  gdaDisplayBoundaries.features.length < 800
) {
  throw new Error("GDA raw display boundary cache is not a valid Urban Areas layer.");
}

if (
  gdaDisplayBoundarySelection.version !== "gda_display_boundary_selection_v1"
) {
  throw new Error("GDA display boundary selection has an invalid version.");
}

if (gdaDisplayBoundarySelection.production_ready !== false) {
  throw new Error("GDA display boundary selection must not be production-ready.");
}

if (
  gdaDisplayBoundarySelection.summary.candidate_count !==
  gdaExpansionCandidates.candidate_areas.length
) {
  throw new Error("GDA display boundary selection candidate count mismatch.");
}

if (gdaDisplayBoundarySelection.summary.selected_feature_count !== 18) {
  throw new Error("GDA display boundary selection should currently contain 18 Urban Area features.");
}

if (gdaDisplayBoundarySelection.summary.fallback_needed_count !== 4) {
  throw new Error("GDA display boundary selection should currently require 4 fallback boundaries.");
}

if (
  gdaDisplayBoundariesSelected.type !== "FeatureCollection" ||
  gdaDisplayBoundariesSelected.features.length !==
    gdaDisplayBoundarySelection.summary.selected_feature_count
) {
  throw new Error("GDA selected display boundary GeoJSON does not match selection summary.");
}

for (const feature of gdaDisplayBoundariesSelected.features) {
  for (const property of [
    "URBAN_AREA_NAME",
    "COUNTY",
    "URBAN_AREA_CODE",
    "gda_candidate_id",
    "display_boundary_source_id",
    "geometry_crs"
  ]) {
    if (!(property in feature.properties)) {
      throw new Error(`GDA selected boundary feature is missing ${property}.`);
    }
  }

  if (feature.properties.display_boundary_source_id !== "cso_urban_areas_2022_generalised_20m") {
    throw new Error("GDA selected boundary feature has an unexpected source id.");
  }
}

if (gdaBoundaryBboxPrep.version !== "gda_boundary_bbox_prep_v1") {
  throw new Error("GDA boundary bbox prep has an invalid version.");
}

if (gdaBoundaryBboxPrep.production_ready !== false) {
  throw new Error("GDA boundary bbox prep must not be production-ready.");
}

if (gdaBoundaryBboxPrep.expansion_step.step !== 3) {
  throw new Error("GDA boundary bbox prep must represent expansion step 3.");
}

if (gdaBoundaryBboxPrep.boundary_caches.small_area.feature_count < 7000) {
  throw new Error("GDA Small Area bbox cache has unexpectedly few features.");
}

if (gdaBoundaryBboxPrep.boundary_caches.garda_division.feature_count < 8) {
  throw new Error("GDA Garda Division bbox cache has unexpectedly few features.");
}

if (
  gdaSmallAreaBbox.features.length !==
  gdaBoundaryBboxPrep.boundary_caches.small_area.feature_count
) {
  throw new Error("GDA Small Area bbox feature count does not match prep summary.");
}

if (
  gdaGardaDivisionBbox.features.length !==
  gdaBoundaryBboxPrep.boundary_caches.garda_division.feature_count
) {
  throw new Error("GDA Garda Division bbox feature count does not match prep summary.");
}

if (gdaBoundaryBboxPrep.fallback_boundary_strategy.candidate_count !== 4) {
  throw new Error("GDA fallback strategy should currently contain 4 candidates.");
}

if (gdaDenominatorOverlapPrep.version !== "gda_denominator_overlap_prep_v1") {
  throw new Error("GDA denominator/overlap prep has an invalid version.");
}

if (gdaDenominatorOverlapPrep.production_ready !== false) {
  throw new Error("GDA denominator/overlap prep must not be production-ready.");
}

if (gdaDenominatorOverlapPrep.expansion_step.step !== 4) {
  throw new Error("GDA denominator/overlap prep must represent expansion step 4.");
}

if (
  gdaDenominatorOverlapPrep.summary.candidate_count !==
  gdaExpansionCandidates.candidate_areas.length
) {
  throw new Error("GDA denominator/overlap candidate count mismatch.");
}

if (
  gdaDenominatorOverlapPrep.summary.computed_area_count !==
  gdaExpansionCandidates.candidate_areas.length
) {
  throw new Error("GDA denominator/overlap should currently compute all display areas.");
}

if (gdaDenominatorOverlapPrep.summary.fallback_computed_count !== 4) {
  throw new Error("GDA denominator/overlap should currently compute 4 fallback proxy areas.");
}

if (gdaDenominatorOverlapPrep.summary.fallback_blocked_count !== 0) {
  throw new Error("GDA denominator/overlap should not block fallback candidates after fallback prep.");
}

if (
  gdaDenominatorOverlapPrep.summary.small_area_source_feature_count !==
  gdaSmallAreaBbox.features.length
) {
  throw new Error("GDA denominator/overlap Small Area source count mismatch.");
}

if (
  gdaDenominatorOverlapPrep.summary.garda_division_source_feature_count !==
  gdaGardaDivisionBbox.features.length
) {
  throw new Error("GDA denominator/overlap Garda source count mismatch.");
}

if (gdaDisplayAreasWgs84.features.length !== gdaExpansionCandidates.candidate_areas.length) {
  throw new Error("GDA WGS84 display area feature count mismatch.");
}

const gdaDisplayFallbackCount = gdaDisplayAreasWgs84.features.filter(
  (feature) => feature.geometry === null
).length;

if (gdaDisplayFallbackCount !== 0) {
  throw new Error("GDA WGS84 display areas should not contain fallback placeholders after rebuild.");
}

const gdaFallbackProxyCount = gdaDisplayAreasWgs84.features.filter(
  (feature) => feature.properties.status === "fallback_display_boundary_prepared"
).length;

if (gdaFallbackProxyCount !== 4) {
  throw new Error("GDA WGS84 display areas should contain 4 fallback proxy boundaries.");
}

if (
  gdaSmallAreaDisplayOverlaps.areas.length !==
  gdaDenominatorOverlapPrep.summary.computed_area_count
) {
  throw new Error("GDA Small Area overlap row count mismatch.");
}

if (
  gdaGardaDivisionDisplayOverlaps.areas.length !==
  gdaDenominatorOverlapPrep.summary.computed_area_count
) {
  throw new Error("GDA Garda Division overlap row count mismatch.");
}

if (gdaAreaDenominators.areas.length !== gdaExpansionCandidates.candidate_areas.length) {
  throw new Error("GDA denominator area count mismatch.");
}

for (const area of gdaSmallAreaDisplayOverlaps.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "display_area_m2",
    "coverage_percent_of_display_area",
    "resident_population",
    "small_area_count",
    "status"
  ]) {
    if (!(property in area)) {
      throw new Error(`GDA Small Area overlap row is missing required property: ${property}`);
    }
  }

  if (area.status !== "computed_from_saps_and_small_area_overlap") {
    throw new Error(`GDA Small Area overlap ${area.area_id} was not computed.`);
  }

  if (area.resident_population <= 0 || area.small_area_count <= 0) {
    throw new Error(`GDA Small Area overlap ${area.area_id} has invalid population coverage.`);
  }

  if (area.coverage_percent_of_display_area < 80) {
    throw new Error(`GDA Small Area overlap ${area.area_id} has low display coverage.`);
  }
}

for (const area of gdaGardaDivisionDisplayOverlaps.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "display_area_m2",
    "coverage_percent_of_display_area",
    "primary_garda_division_code_2025",
    "primary_garda_division_name_2025",
    "source_geography_status",
    "status"
  ]) {
    if (!(property in area)) {
      throw new Error(`GDA Garda Division overlap row is missing required property: ${property}`);
    }
  }

  if (area.status !== "computed_from_garda_2025_boundary_overlap") {
    throw new Error(`GDA Garda Division overlap ${area.area_id} was not computed.`);
  }

  if (area.coverage_percent_of_display_area < 80) {
    throw new Error(`GDA Garda Division overlap ${area.area_id} has low display coverage.`);
  }
}

for (const area of gdaAreaDenominators.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "resident_population",
    "denominator_status",
    "production_ready",
    "source_ids",
    "caveats"
  ]) {
    if (!(property in area)) {
      throw new Error(`GDA area denominator row is missing required property: ${property}`);
    }
  }

  if (area.production_ready !== false) {
    throw new Error(`GDA area denominator ${area.area_id} must not be production-ready.`);
  }

  if (!Array.isArray(area.source_ids) || !Array.isArray(area.caveats)) {
    throw new Error(`GDA area denominator ${area.area_id} has invalid source metadata.`);
  }
}

if (gdaGardaMappingReview.version !== "gda_garda_mapping_review_v1") {
  throw new Error("GDA Garda mapping review has an invalid version.");
}

if (gdaGardaMappingReview.production_ready !== false) {
  throw new Error("GDA Garda mapping review must not be production-ready.");
}

if (
  gdaGardaMappingReview.mainline_progress?.step !== 4 ||
  gdaGardaMappingReview.mainline_progress?.total_steps !== 5 ||
  gdaGardaMappingReview.mainline_progress?.next_step !==
    "recalculate_gda_readiness_and_publish_updated_layer"
) {
  throw new Error("GDA Garda mapping review mainline progress is unexpected.");
}

if (
  gdaGardaMappingReview.summary.reviewed_mapping_count !== 7 ||
  gdaGardaMappingReview.summary.candidate_area_count !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaGardaMappingReview.summary.safe_candidate_mapping_count !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaGardaMappingReview.summary.below_display_overlap_threshold_count !== 2 ||
  gdaGardaMappingReview.summary.production_ready_count !== 0
) {
  throw new Error("GDA Garda mapping review summary is unexpected.");
}

for (const mapping of gdaGardaMappingReview.reviewed_mappings) {
  for (const property of [
    "garda_2025_name",
    "cjq06_code",
    "cjq06_name",
    "mapping_status",
    "match_quality",
    "safe_for_candidate_rate",
    "review_required",
    "production_ready"
  ]) {
    if (!(property in mapping)) {
      throw new Error(`GDA Garda mapping review row is missing required property: ${property}`);
    }
  }

  if (mapping.safe_for_candidate_rate !== true || mapping.production_ready !== false) {
    throw new Error(`GDA Garda mapping ${mapping.garda_2025_name} has invalid review state.`);
  }
}

for (const area of gdaGardaMappingReview.area_review) {
  for (const property of [
    "area_id",
    "area_name",
    "primary_garda_2025_name",
    "candidate_cjq06_code",
    "candidate_cjq06_name",
    "mapping_status",
    "safe_for_candidate_rate",
    "review_status",
    "production_ready",
    "caveats"
  ]) {
    if (!(property in area)) {
      throw new Error(`GDA Garda mapping area review is missing required property: ${property}`);
    }
  }

  if (area.safe_for_candidate_rate !== true || area.production_ready !== false) {
    throw new Error(`GDA Garda mapping area ${area.area_id} has invalid review state.`);
  }

  if (!Array.isArray(area.caveats)) {
    throw new Error(`GDA Garda mapping area ${area.area_id} caveats must be an array.`);
  }
}

if (gdaCjq06ScorePrep.version !== "gda_cjq06_score_prep_v1") {
  throw new Error("GDA CJQ06 score prep has an invalid version.");
}

if (gdaCjq06ScorePrep.production_ready !== false) {
  throw new Error("GDA CJQ06 score prep must not be production-ready.");
}

if (gdaCjq06ScorePrep.expansion_step.step !== 5) {
  throw new Error("GDA CJQ06 score prep must represent expansion step 5.");
}

if (gdaCjq06AreaCrimeSignals.version !== "gda_cjq06_area_crime_signals_v1") {
  throw new Error("GDA CJQ06 area crime signals have an invalid version.");
}

if (gdaScoringReadiness.version !== "gda_scoring_readiness_v1") {
  throw new Error("GDA scoring readiness has an invalid version.");
}

if (gdaScorePrep.version !== "gda_score_prep_v1") {
  throw new Error("GDA score prep has an invalid version.");
}

if (gdaScoreExplanations.version !== "gda_score_explanations_v1") {
  throw new Error("GDA score explanations have an invalid version.");
}

if (
  gdaCjq06ScorePrep.summary.candidate_count !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaCjq06ScorePrep.summary.computed_signal_count !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaCjq06ScorePrep.summary.score_ready_count !== 11 ||
  gdaCjq06ScorePrep.summary.manual_mapping_review_count !== 0 ||
  gdaCjq06ScorePrep.summary.fallback_blocked_count !== 0
) {
  throw new Error("GDA CJQ06 score prep summary is unexpected.");
}

if (
  gdaCjq06AreaCrimeSignals.areas.length !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaScoringReadiness.areas.length !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaScorePrep.areas.length !== gdaExpansionCandidates.candidate_areas.length ||
  gdaScoreExplanations.areas.length !==
    gdaExpansionCandidates.candidate_areas.length
) {
  throw new Error("GDA score-prep output row count mismatch.");
}

for (const signal of gdaCjq06AreaCrimeSignals.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "source_table_id",
    "source_period",
    "source_geography_2025",
    "source_geography_cjq06",
    "old_new_mapping_status",
    "rate_status",
    "production_ready"
  ]) {
    if (!(property in signal)) {
      throw new Error(`GDA CJQ06 area signal is missing required property: ${property}`);
    }
  }

  if (signal.production_ready !== false) {
    throw new Error(`GDA CJQ06 signal ${signal.area_id} must not be production-ready.`);
  }
}

for (const readiness of gdaScoringReadiness.areas) {
  for (const property of [
    "area_id",
    "status",
    "eligible_for_score_prep",
    "eligible_for_v1_review",
    "production_ready",
    "blockers",
    "blocker_labels"
  ]) {
    if (!(property in readiness)) {
      throw new Error(`GDA readiness row is missing required property: ${property}`);
    }
  }

  if (readiness.production_ready !== false) {
    throw new Error(`GDA readiness ${readiness.area_id} must not be production-ready.`);
  }

  if (!Array.isArray(readiness.blockers) || !Array.isArray(readiness.blocker_labels)) {
    throw new Error(`GDA readiness ${readiness.area_id} has invalid blockers.`);
  }
}

for (const score of gdaScorePrep.areas) {
  for (const property of [
    "area_id",
    "score_prep_status",
    "candidate_score",
    "production_ready",
    "publication_status",
    "blockers",
    "score_inputs"
  ]) {
    if (!(property in score)) {
      throw new Error(`GDA score prep row is missing required property: ${property}`);
    }
  }

  if (score.production_ready !== false || score.publication_status !== "not_map_published") {
    throw new Error(`GDA score prep ${score.area_id} must remain unpublished.`);
  }
}

for (const explanation of gdaScoreExplanations.areas) {
  for (const property of [
    "area_id",
    "candidate_score",
    "score_prep_status",
    "used_cjq06_candidate_signal",
    "blocked_data",
    "summary_label"
  ]) {
    if (!(property in explanation)) {
      throw new Error(`GDA score explanation is missing required property: ${property}`);
    }
  }

  if (!Array.isArray(explanation.blocked_data)) {
    throw new Error(`GDA score explanation ${explanation.area_id} has invalid blocked data.`);
  }
}

if (gdaMapPublicationQa.version !== "gda_map_publication_qa_v1") {
  throw new Error("GDA map publication QA has an invalid version.");
}

if (gdaMapPublicationQa.production_ready !== false) {
  throw new Error("GDA map publication QA must not be production-ready.");
}

if (
  gdaMapPublicationQa.summary.current_runtime_area_count !==
    currentAreas.features.length ||
  gdaMapPublicationQa.summary.gda_published_area_count !==
    gdaExpansionCandidates.candidate_areas.length -
      gdaMapPublicationQa.summary.fallback_unpublished_count ||
  gdaMapPublicationQa.summary.score_ready_published_count !== 11 ||
  gdaMapPublicationQa.summary.blocked_published_count !== 1 ||
  gdaMapPublicationQa.summary.fallback_proxy_published_count !== 3 ||
  gdaMapPublicationQa.summary.fallback_unpublished_count !== 1 ||
  gdaMapPublicationQa.summary.high_priority_issue_count !== 0
) {
  throw new Error("GDA map publication QA summary is unexpected.");
}

if (
  gdaMapPublicationQa.mainline_progress?.step !== 5 ||
  gdaMapPublicationQa.mainline_progress?.total_steps !== 5 ||
  gdaMapPublicationQa.mainline_progress?.status !== "complete"
) {
  throw new Error("GDA map publication QA mainline progress is unexpected.");
}

const gdaRuntimeFeatures = currentAreas.features.filter(
  (feature) => feature.properties.coverage_scope === "greater_dublin_area"
);

if (
  currentAreas.features.length !==
  seed.features.length +
    gdaExpansionCandidates.candidate_areas.length -
    gdaMapPublicationQa.summary.fallback_unpublished_count
) {
  throw new Error("Runtime areas should include Dublin seed areas plus published GDA prototype areas.");
}

if (
  gdaRuntimeFeatures.length !==
  gdaExpansionCandidates.candidate_areas.length -
    gdaMapPublicationQa.summary.fallback_unpublished_count
) {
  throw new Error("Runtime areas should include all map-published GDA prototype areas.");
}

for (const feature of gdaRuntimeFeatures) {
  for (const property of [
    "coverage_scope",
    "publication_status",
    "score_prep_status",
    "score_production_status",
    "gda_publication_qa_status"
  ]) {
    if (!(property in feature.properties)) {
      throw new Error(`GDA runtime feature is missing required property: ${property}`);
    }
  }

  if (feature.properties.score_production_status !== "gda_prototype_not_production") {
    throw new Error(`GDA runtime feature ${feature.properties.id} has invalid production status.`);
  }

  if (feature.properties.score_prep_status === "blocked") {
    if (feature.properties.display_color !== "#9CA3AF") {
      throw new Error(`Blocked GDA feature ${feature.properties.id} must use muted display color.`);
    }
  } else if (
    feature.properties.score_prep_status !== "candidate_score_ready_for_review"
  ) {
    throw new Error(`GDA feature ${feature.properties.id} has unexpected score prep status.`);
  }
}

if (gdaBlockerAudit.version !== "gda_blocker_audit_v1") {
  throw new Error("GDA blocker audit has an invalid version.");
}

if (gdaBlockerAudit.production_ready !== false) {
  throw new Error("GDA blocker audit must not be production-ready.");
}

if (
  gdaBlockerAudit.mainline_progress?.step !== 1 ||
  gdaBlockerAudit.mainline_progress?.total_steps !== 5 ||
  gdaBlockerAudit.mainline_progress?.next_step !==
    "import_or_prepare_fallback_display_boundaries"
) {
  throw new Error("GDA blocker audit mainline progress is unexpected.");
}

if (
  gdaBlockerAudit.summary.total_candidate_count !==
    gdaExpansionCandidates.candidate_areas.length ||
  gdaBlockerAudit.summary.score_ready_count !== 11 ||
  gdaBlockerAudit.summary.blocked_count !== 2 ||
  gdaBlockerAudit.summary.fallback_boundary_blocked_count !== 0 ||
  gdaBlockerAudit.summary.garda_mapping_review_blocked_count !== 0 ||
  gdaBlockerAudit.summary.map_published_count !==
    gdaExpansionCandidates.candidate_areas.length -
      gdaMapPublicationQa.summary.fallback_unpublished_count ||
  gdaBlockerAudit.summary.not_map_published_count !==
    gdaMapPublicationQa.summary.fallback_unpublished_count
) {
  throw new Error("GDA blocker audit summary is unexpected.");
}

const fallbackQueue = gdaBlockerAudit.next_action_queue.find(
  (item) => item.action === "fallback_display_boundaries"
);
const mappingQueue = gdaBlockerAudit.next_action_queue.find(
  (item) => item.action === "old_new_garda_mapping_review"
);

if (!fallbackQueue || fallbackQueue.area_ids.length !== 0) {
  throw new Error("GDA blocker audit fallback queue is unexpected.");
}

if (!mappingQueue || mappingQueue.area_ids.length !== 0) {
  throw new Error("GDA blocker audit mapping review queue is unexpected.");
}

for (const area of gdaBlockerAudit.areas) {
  for (const property of [
    "area_id",
    "area_name",
    "status",
    "primary_blocker_type",
    "published_to_map",
    "publication_status",
    "next_action",
    "blockers",
    "production_ready"
  ]) {
    if (!(property in area)) {
      throw new Error(`GDA blocker audit row is missing required property: ${property}`);
    }
  }

  if (area.production_ready !== false) {
    throw new Error(`GDA blocker audit row ${area.area_id} must not be production-ready.`);
  }

  if (!Array.isArray(area.blockers)) {
    throw new Error(`GDA blocker audit row ${area.area_id} blockers must be an array.`);
  }
}

if (gdaFallbackBoundaryPrep.version !== "gda_fallback_boundary_prep_v1") {
  throw new Error("GDA fallback boundary prep has an invalid version.");
}

if (gdaFallbackBoundaryPrep.production_ready !== false) {
  throw new Error("GDA fallback boundary prep must not be production-ready.");
}

if (
  gdaFallbackBoundaryPrep.mainline_progress?.step !== 2 ||
  gdaFallbackBoundaryPrep.mainline_progress?.total_steps !== 5 ||
  gdaFallbackBoundaryPrep.mainline_progress?.next_step !==
    "rebuild_gda_denominator_and_overlap"
) {
  throw new Error("GDA fallback boundary prep mainline progress is unexpected.");
}

if (
  gdaFallbackBoundaryPrep.summary.fallback_candidate_count !== 4 ||
  gdaFallbackBoundaryPrep.summary.prepared_boundary_count !== 4 ||
  gdaFallbackBoundaryPrep.summary.component_area_count !== 7 ||
  gdaFallbackBoundaryPrep.summary.production_ready_count !== 0
) {
  throw new Error("GDA fallback boundary prep summary is unexpected.");
}

if (
  gdaFallbackDisplayBoundaries.type !== "FeatureCollection" ||
  gdaFallbackDisplayBoundaries.features.length !== 4
) {
  throw new Error("GDA fallback display boundaries should contain 4 features.");
}

const fallbackBoundaryIds = new Set(
  gdaFallbackDisplayBoundaries.features.map((feature) => feature.properties.id)
);
const expectedFallbackBoundaryIds = gdaDisplayBoundarySelection.candidate_selections
  .filter((selection) => selection.status === "needs_fallback_boundary")
  .map((selection) => selection.candidate_id);

for (const expectedAreaId of expectedFallbackBoundaryIds) {
  if (!fallbackBoundaryIds.has(expectedAreaId)) {
    throw new Error(`GDA fallback boundary is missing ${expectedAreaId}.`);
  }
}

for (const feature of gdaFallbackDisplayBoundaries.features) {
  for (const property of [
    "id",
    "name",
    "type",
    "fallback_method",
    "source_component_area_ids",
    "source_boundary_ids",
    "production_ready",
    "map_publication_status",
    "caveats"
  ]) {
    if (!(property in feature.properties)) {
      throw new Error(`GDA fallback boundary is missing required property: ${property}`);
    }
  }

  if (feature.geometry?.type !== "MultiPolygon") {
    throw new Error(`GDA fallback boundary ${feature.properties.id} must be a MultiPolygon.`);
  }

  if (feature.properties.production_ready !== false) {
    throw new Error(`GDA fallback boundary ${feature.properties.id} must not be production-ready.`);
  }

  if (
    feature.properties.map_publication_status !==
    "prepared_not_published_pending_overlap_rebuild"
  ) {
    throw new Error(`GDA fallback boundary ${feature.properties.id} has invalid publication status.`);
  }

  if (
    !Array.isArray(feature.properties.source_component_area_ids) ||
    feature.properties.source_component_area_ids.length === 0 ||
    !Array.isArray(feature.properties.caveats)
  ) {
    throw new Error(`GDA fallback boundary ${feature.properties.id} has invalid metadata.`);
  }
}

for (const cachedPlace of geocodeCache) {
  for (const property of ["query", "label", "lat", "lon", "provider", "confidence"]) {
    if (!(property in cachedPlace)) {
      throw new Error(`Geocode cache entry is missing required property: ${property}`);
    }
  }

  if (
    cachedPlace.lat < -90 ||
    cachedPlace.lat > 90 ||
    cachedPlace.lon < -180 ||
    cachedPlace.lon > 180
  ) {
    throw new Error(`Geocode cache entry ${cachedPlace.label} has invalid coordinates.`);
  }
}

for (const property of [
  "area_count",
  "low_coverage_area_count",
  "overlapping_pair_count",
  "internal_gap_hint_count",
  "high_priority_issue_count",
  "status"
]) {
  if (!(property in mapCoverageQa.summary)) {
    throw new Error(`Map coverage QA summary is missing required property: ${property}`);
  }
}

if (mapCoverageQa.summary.area_count !== seed.features.length) {
  throw new Error("Map coverage QA area count does not match seed areas.");
}

console.log(
  `Verified ${seed.features.length} seed areas, ${places.length} places, ${dataSources.length} data sources, ${baseline.areas.length} baseline inputs, ${baselineV1.areas.length} baseline v1 inputs, ${csoCrimeCandidates.candidate_tables.length} CSO crime candidate tables, ${cjq06DivisionSignals.divisions.length} CJQ06 division signals, ${gardaDivisionAreaMap.areas.length} Garda division area mappings, ${areaDenominators.areas.length} area denominators, ${sapsSmallAreaPopulationIndex.small_areas.length} SAPS population rows, ${smallAreaDisplayOverlaps.areas.length} Small Area overlap rows, ${gardaDivisionDisplayOverlaps.areas.length} Garda Division overlap rows, ${gardaDivisionCodeSystemReview.old_to_new_candidate_mappings.length} Garda code mapping rows, ${boundaryResourceStatus.resources.length} boundary resources, ${geographyCrosswalk.rows.length} geography crosswalk rows, ${areaCrimeSignals.areas.length} area crime signals, ${scoringReadiness.areas.length} scoring readiness rows, ${scoreExplanations.areas.length} score explanation rows, ${gdaExpansionPlan.candidate_areas.length} GDA expansion candidates, ${gdaSmallAreaBbox.features.length} GDA Small Area bbox features, ${gdaGardaDivisionBbox.features.length} GDA Garda Division bbox features, ${gdaAreaDenominators.areas.length} GDA denominator rows, ${gdaSmallAreaDisplayOverlaps.areas.length} GDA Small Area overlap rows, ${gdaGardaDivisionDisplayOverlaps.areas.length} GDA Garda overlap rows, ${gdaGardaMappingReview.reviewed_mappings.length} GDA Garda mapping review rows, ${gdaCjq06AreaCrimeSignals.summary.computed_signal_count} GDA CJQ06 candidate signals, ${gdaScorePrep.summary.candidate_score_ready_count} GDA score-prep-ready rows, ${gdaMapPublicationQa.summary.gda_published_area_count} GDA published prototype areas, ${gdaMapPublicationQa.summary.blocked_published_count} GDA blocked context areas, ${gdaBlockerAudit.summary.blocked_count} GDA blocker audit rows, ${gdaFallbackDisplayBoundaries.features.length} GDA fallback boundaries, ${mapCoverageQa.summary.overlapping_pair_count} coverage QA overlaps, ${mapCoverageQa.summary.internal_gap_hint_count} coverage QA gap hints, ${geocodeCache.length} geocode cache rows, ${currentAreas.features.length} current areas, ${mapLayerVersions.length} layer versions, and ${apiClients.length} API clients.`
);

function assertArray(value, label) {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array.`);
  }
}
