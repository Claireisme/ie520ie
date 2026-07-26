import fs from "node:fs";

const cjq06SignalsPath = new URL(
  "../data/processed/cjq06-division-crime-signals.json",
  import.meta.url
);
const gardaBoundaryPath = new URL(
  "../data/raw/boundaries/garda-divisions-2025-dublin-bbox.geojson",
  import.meta.url
);
const gardaOverlapPath = new URL(
  "../data/processed/garda-division-display-overlaps.json",
  import.meta.url
);
const crosswalkPath = new URL(
  "../data/processed/geography-crosswalk.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/garda-division-code-system-review.json",
  import.meta.url
);

const cjq06Signals = JSON.parse(fs.readFileSync(cjq06SignalsPath, "utf8"));
const gardaBoundary = JSON.parse(fs.readFileSync(gardaBoundaryPath, "utf8"));
const gardaOverlap = JSON.parse(fs.readFileSync(gardaOverlapPath, "utf8"));
const crosswalk = JSON.parse(fs.readFileSync(crosswalkPath, "utf8"));

const cjq06DmrDivisions = cjq06Signals.divisions.filter((division) =>
  division.garda_division_name.includes("D.M.R.")
);
const garda2025DmrDivisions = gardaBoundary.features
  .filter((feature) => feature.properties.Division?.startsWith("DMR "))
  .map((feature) => ({
    code: String(feature.properties.Division_C),
    name: feature.properties.Division,
    population: feature.properties.Pop_by_Div,
    area_km2: feature.properties.Area_sq_km
  }))
  .sort((a, b) => a.code.localeCompare(b.code));

const manualCandidateMap = new Map([
  ["61", "0602"],
  ["62", "0601"],
  ["63", "0606"],
  ["64", "0604"],
  ["65", null],
  ["66", "0605"]
]);

const garda2025ByCode = new Map(
  garda2025DmrDivisions.map((division) => [division.code, division])
);
const oldToNewRows = cjq06DmrDivisions.map((division) => {
  const candidateCode = manualCandidateMap.get(division.garda_division_code);
  const candidate = candidateCode ? garda2025ByCode.get(candidateCode) : null;
  const nameMatchQuality = candidate
    ? compareNames(division.garda_division_name, candidate.name)
    : "no_current_2025_equivalent_found";

  return {
    cjq06_division_code: division.garda_division_code,
    cjq06_division_name: division.garda_division_name,
    candidate_garda_2025_code: candidate?.code ?? null,
    candidate_garda_2025_name: candidate?.name ?? null,
    name_match_quality: nameMatchQuality,
    mapping_status:
      candidate && nameMatchQuality !== "weak_name_match"
        ? "candidate_mapping_name_aligned"
        : "unresolved_requires_official_review",
    review_notes: candidate
      ? "Candidate selected by DMR name continuity between CJQ06 label and Garda 2025 boundary label."
      : "CJQ06 D.M.R. Eastern has no direct DMR EAST/EASTERN division in the cached Garda 2025 boundary set."
  };
});

const mappingByOldCode = new Map(
  oldToNewRows.map((row) => [row.cjq06_division_code, row])
);
const overlapByAreaId = new Map(
  gardaOverlap.areas.map((area) => [area.area_id, area])
);

const areaRows = crosswalk.rows.map((row) => {
  const mapping = mappingByOldCode.get(row.source_geography_id);
  const overlap = overlapByAreaId.get(row.area_id);
  const candidateCode = mapping?.candidate_garda_2025_code ?? null;
  const primaryCode = overlap?.primary_garda_division_code_2025 ?? null;
  const candidateOverlap = overlap?.overlaps.find(
    (entry) => entry.garda_division_code_2025 === candidateCode
  );
  const primaryAligned = Boolean(candidateCode && candidateCode === primaryCode);
  const candidateOverlapPercent =
    candidateOverlap?.overlap_percent_of_display_area ?? null;
  const candidateSourceOverlapPercent =
    candidateOverlap?.overlap_percent_of_garda_division ?? null;

  return {
    area_id: row.area_id,
    area_name: row.area_name,
    cjq06_division_code: row.source_geography_id,
    cjq06_division_name: row.source_geography_name,
    candidate_garda_2025_code: candidateCode,
    candidate_garda_2025_name: mapping?.candidate_garda_2025_name ?? null,
    primary_garda_2025_code: primaryCode,
    primary_garda_2025_name: overlap?.primary_garda_division_name_2025 ?? null,
    primary_overlap_percent_of_display_area:
      overlap?.primary_overlap_percent_of_display_area ?? null,
    candidate_overlap_percent_of_display_area: candidateOverlapPercent,
    candidate_overlap_percent_of_garda_division: candidateSourceOverlapPercent,
    review_status: classifyAreaReview({
      mapping,
      primaryAligned,
      candidateOverlapPercent
    }),
    safe_for_candidate_rate: Boolean(
      mapping?.mapping_status === "candidate_mapping_name_aligned" &&
        primaryAligned &&
        candidateOverlapPercent >= 80
    )
  };
});

const review = {
  version: "garda_division_code_system_review_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  source_status: "candidate_review_completed_pending_official_signoff",
  sources: {
    cjq06_signal: "data/processed/cjq06-division-crime-signals.json",
    garda_2025_boundary:
      "data/raw/boundaries/garda-divisions-2025-dublin-bbox.geojson",
    garda_2025_overlap:
      "data/processed/garda-division-display-overlaps.json"
  },
  caveats: [
    "This is a candidate mapping review, not an official Garda/CSO concordance.",
    "CJQ06 exposes the older 28 Garda Division code system; the current Garda boundary map uses 2025 Operating Model divisions.",
    "Only name-aligned rows with a dominant 2025 overlap are marked safe for candidate-rate development."
  ],
  old_to_new_candidate_mappings: oldToNewRows,
  display_area_review: areaRows,
  summary: {
    cjq06_dmr_division_count: cjq06DmrDivisions.length,
    garda_2025_dmr_division_count: garda2025DmrDivisions.length,
    name_aligned_candidate_count: oldToNewRows.filter(
      (row) => row.mapping_status === "candidate_mapping_name_aligned"
    ).length,
    unresolved_candidate_count: oldToNewRows.filter(
      (row) => row.mapping_status !== "candidate_mapping_name_aligned"
    ).length,
    safe_display_area_candidate_rate_count: areaRows.filter(
      (row) => row.safe_for_candidate_rate
    ).length,
    blocked_display_area_count: areaRows.filter(
      (row) => !row.safe_for_candidate_rate
    ).length
  }
};

fs.writeFileSync(outputPath, `${JSON.stringify(review, null, 2)}\n`);
updateCrosswalk(areaRows, review.generated_at);

console.log(
  `Reviewed ${oldToNewRows.length} CJQ06 DMR mappings and ${areaRows.length} display-area mappings.`
);

function compareNames(oldName, newName) {
  const normalizedOld = oldName
    .replace("D.M.R.", "DMR")
    .replace("Garda Division", "")
    .trim()
    .toUpperCase();
  const normalizedNew = newName.trim().toUpperCase();

  if (normalizedOld === normalizedNew) {
    return "exact_normalized_name_match";
  }

  const replacements = new Map([
    ["DMR NORTHERN", "DMR NORTH"],
    ["DMR SOUTHERN", "DMR SOUTH"],
    ["DMR WESTERN", "DMR WEST"]
  ]);

  if (replacements.get(normalizedOld) === normalizedNew) {
    return "renamed_directional_match";
  }

  return "weak_name_match";
}

function classifyAreaReview({ mapping, primaryAligned, candidateOverlapPercent }) {
  if (!mapping || mapping.mapping_status !== "candidate_mapping_name_aligned") {
    return "blocked_unresolved_old_to_new_division_mapping";
  }

  if (!primaryAligned) {
    return "blocked_candidate_mapping_conflicts_with_primary_2025_overlap";
  }

  if (candidateOverlapPercent < 80) {
    return "blocked_area_split_across_2025_divisions";
  }

  return "candidate_rate_mapping_ready_not_production";
}

function updateCrosswalk(areaRows, generatedAt) {
  const areaReviewById = new Map(areaRows.map((row) => [row.area_id, row]));

  crosswalk.generated_at = generatedAt;
  crosswalk.source_status =
    "garda_code_system_candidate_review_completed_pending_official_signoff";
  crosswalk.garda_code_system_review =
    "data/processed/garda-division-code-system-review.json";
  crosswalk.rows = crosswalk.rows.map((row) => {
    const reviewRow = areaReviewById.get(row.area_id);

    return {
      ...row,
      code_mapping_review_status: reviewRow?.review_status ?? null,
      candidate_garda_2025_code: reviewRow?.candidate_garda_2025_code ?? null,
      candidate_garda_2025_name: reviewRow?.candidate_garda_2025_name ?? null,
      candidate_overlap_percent_of_display_area:
        reviewRow?.candidate_overlap_percent_of_display_area ?? null,
      source_overlap_percent:
        reviewRow?.candidate_overlap_percent_of_garda_division ?? null,
      safe_for_candidate_rate: reviewRow?.safe_for_candidate_rate ?? false,
      status: reviewRow?.safe_for_candidate_rate
        ? "boundary_overlap_reviewed_name_aligned_candidate_only"
        : "garda_mapping_review_completed_rate_blocked"
    };
  });

  fs.writeFileSync(crosswalkPath, `${JSON.stringify(crosswalk, null, 2)}\n`);
}
