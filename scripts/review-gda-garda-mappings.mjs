import fs from "node:fs";

const divisionSignalsPath = new URL(
  "../data/processed/cjq06-division-crime-signals.json",
  import.meta.url
);
const gdaGardaOverlapsPath = new URL(
  "../data/processed/gda-garda-division-display-overlaps.json",
  import.meta.url
);
const gdaCandidatesPath = new URL(
  "../data/seed/gda-expansion-candidates.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/gda-garda-mapping-review.json",
  import.meta.url
);

const divisionSignals = readJson(divisionSignalsPath);
const gdaGardaOverlaps = readJson(gdaGardaOverlapsPath);
const gdaCandidates = readJson(gdaCandidatesPath);
const divisionSignalByCode = new Map(
  divisionSignals.divisions.map((division) => [
    division.garda_division_code,
    division
  ])
);
const overlapByAreaId = new Map(
  gdaGardaOverlaps.areas.map((area) => [area.area_id, area])
);

const reviewedMappings = [
  {
    garda_2025_name: "DMR NORTH",
    cjq06_code: "63",
    mapping_status: "reviewed_name_aligned_mapping",
    match_quality: "renamed_directional_match",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "DMR NORTH aligns by name continuity with CJQ06 D.M.R. Northern; approved for GDA candidate review only."
  },
  {
    garda_2025_name: "DMR SOUTH",
    cjq06_code: "64",
    mapping_status: "reviewed_name_aligned_mapping",
    match_quality: "renamed_directional_match",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "DMR SOUTH aligns by name continuity with CJQ06 D.M.R. Southern; approved for GDA candidate review only."
  },
  {
    garda_2025_name: "DMR WEST",
    cjq06_code: "66",
    mapping_status: "reviewed_name_aligned_mapping",
    match_quality: "renamed_directional_match",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "DMR WEST aligns by name continuity with CJQ06 D.M.R. Western; approved for GDA candidate review only."
  },
  {
    garda_2025_name: "DMR EAST",
    cjq06_code: "65",
    mapping_status: "reviewed_name_aligned_mapping",
    match_quality: "renamed_directional_match",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "DMR EAST aligns by name continuity with CJQ06 D.M.R. Eastern; approved for GDA candidate review only."
  },
  {
    garda_2025_name: "KILDARE / CARLOW",
    cjq06_code: "45",
    mapping_status: "reviewed_county_component_mapping",
    match_quality: "county_component_of_combined_2025_division",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "GDA candidate areas are in Kildare. CJQ06 Kildare is accepted as a county-component candidate signal for review, while the 2025 boundary remains KILDARE / CARLOW."
  },
  {
    garda_2025_name: "MEATH / WESTMEATH",
    cjq06_code: "42",
    mapping_status: "reviewed_county_component_mapping",
    match_quality: "county_component_of_combined_2025_division",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "GDA candidate areas are in Meath. CJQ06 Meath is accepted as a county-component candidate signal for review, while the 2025 boundary remains MEATH / WESTMEATH."
  },
  {
    garda_2025_name: "WEXFORD / WICKLOW",
    cjq06_code: "43",
    mapping_status: "reviewed_county_component_mapping",
    match_quality: "county_component_of_combined_2025_division",
    safe_for_candidate_rate: true,
    review_required: false,
    note:
      "GDA candidate areas are in Wicklow. CJQ06 Wicklow is accepted as a county-component candidate signal for review, while the 2025 boundary remains WEXFORD / WICKLOW."
  }
].map((mapping) => {
  const signal = divisionSignalByCode.get(mapping.cjq06_code);

  if (!signal) {
    throw new Error(
      `Missing CJQ06 division signal for reviewed mapping ${mapping.garda_2025_name}.`
    );
  }

  return {
    ...mapping,
    cjq06_name: signal.garda_division_name,
    source_period: signal.source_period,
    raw_incident_count: signal.raw_incident_count,
    crime_rate_signal: signal.crime_rate_signal,
    production_ready: false
  };
});
const mappingByGarda2025Name = new Map(
  reviewedMappings.map((mapping) => [mapping.garda_2025_name, mapping])
);
const areaReview = gdaCandidates.candidate_areas.map((candidate) => {
  const overlap = overlapByAreaId.get(candidate.id);
  const primaryName = overlap?.primary_garda_division_name_2025 ?? null;
  const mapping = primaryName ? mappingByGarda2025Name.get(primaryName) : null;
  const primaryDisplayOverlap =
    overlap?.primary_overlap_percent_of_display_area ?? null;

  return {
    area_id: candidate.id,
    area_name: candidate.name,
    county_or_local_authority: candidate.county_or_local_authority,
    primary_garda_2025_name: primaryName,
    primary_overlap_percent_of_display_area: primaryDisplayOverlap,
    candidate_cjq06_code: mapping?.cjq06_code ?? null,
    candidate_cjq06_name: mapping?.cjq06_name ?? null,
    mapping_status: mapping?.mapping_status ?? "missing_gda_mapping_review",
    match_quality: mapping?.match_quality ?? null,
    safe_for_candidate_rate:
      mapping?.safe_for_candidate_rate === true &&
      typeof primaryDisplayOverlap === "number",
    review_status: mapping
      ? "reviewed_for_gda_candidate_signal"
      : "blocked_missing_gda_mapping_review",
    production_ready: false,
    caveats: [
      "This review only allows non-production GDA candidate scoring.",
      "The mapped signal is an official CJQ06 Garda Division aggregate, not a street-level or live incident source.",
      ...(mapping?.mapping_status === "reviewed_county_component_mapping"
        ? [
            "The current Garda 2025 boundary is a combined division; county-component mapping must be reviewed again before production."
          ]
        : []),
      ...(typeof primaryDisplayOverlap === "number" && primaryDisplayOverlap < 80
        ? [
            "Primary Garda 2025 display overlap is below the GDA scoring threshold; the area remains blocked from score readiness."
          ]
        : [])
    ]
  };
});

const output = {
  version: "gda_garda_mapping_review_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  active_mainline: "gda_data_admission_hardening",
  mainline_progress: {
    step: 4,
    total_steps: 5,
    status: "complete",
    next_step: "recalculate_gda_readiness_and_publish_updated_layer"
  },
  source_inputs: {
    cjq06_division_signals: "data/processed/cjq06-division-crime-signals.json",
    gda_garda_overlaps:
      "data/processed/gda-garda-division-display-overlaps.json",
    gda_candidates: "data/seed/gda-expansion-candidates.json"
  },
  summary: {
    reviewed_mapping_count: reviewedMappings.length,
    candidate_area_count: areaReview.length,
    safe_candidate_mapping_count: areaReview.filter(
      (area) => area.safe_for_candidate_rate
    ).length,
    below_display_overlap_threshold_count: areaReview.filter(
      (area) =>
        typeof area.primary_overlap_percent_of_display_area === "number" &&
        area.primary_overlap_percent_of_display_area < 80
    ).length,
    production_ready_count: 0
  },
  reviewed_mappings: reviewedMappings,
  area_review: areaReview,
  caveats: [
    "Mappings are accepted only for non-production candidate review.",
    "Production launch still requires legal/source review and final geography governance.",
    "Areas below display-overlap threshold remain blocked even when the old/new Garda mapping is reviewed."
  ]
};

writeJson(outputPath, output);

console.log(
  `Reviewed ${output.summary.reviewed_mapping_count} GDA Garda mappings for ${output.summary.candidate_area_count} candidate areas.`
);
console.log(
  `${output.summary.safe_candidate_mapping_count} areas have reviewed candidate mappings; ${output.summary.below_display_overlap_threshold_count} remain below display-overlap threshold.`
);

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
