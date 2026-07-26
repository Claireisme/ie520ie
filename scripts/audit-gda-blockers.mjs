import fs from "node:fs";

const candidatesPath = new URL(
  "../data/seed/gda-expansion-candidates.json",
  import.meta.url
);
const boundarySelectionPath = new URL(
  "../data/processed/gda-display-boundary-selection.json",
  import.meta.url
);
const readinessPath = new URL(
  "../data/processed/gda-scoring-readiness.json",
  import.meta.url
);
const scorePrepPath = new URL("../data/processed/gda-score-prep.json", import.meta.url);
const crimeSignalsPath = new URL(
  "../data/processed/gda-cjq06-area-crime-signals.json",
  import.meta.url
);
const publicationQaPath = new URL(
  "../data/processed/gda-map-publication-qa.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/gda-blocker-audit.json",
  import.meta.url
);

const candidates = readJson(candidatesPath);
const boundarySelection = readJson(boundarySelectionPath);
const readiness = readJson(readinessPath);
const scorePrep = readJson(scorePrepPath);
const crimeSignals = readJson(crimeSignalsPath);
const publicationQa = readJson(publicationQaPath);

const boundaryByAreaId = new Map(
  boundarySelection.candidate_selections.map((selection) => [
    selection.candidate_id,
    selection
  ])
);
const readinessByAreaId = new Map(
  readiness.areas.map((area) => [area.area_id, area])
);
const scoreByAreaId = new Map(scorePrep.areas.map((area) => [area.area_id, area]));
const signalByAreaId = new Map(
  crimeSignals.areas.map((area) => [area.area_id, area])
);
const publishedAreaIds = new Set(
  publicationQa.summary.gda_published_area_count > 0
    ? readPublishedAreaIds()
    : []
);

const areas = candidates.candidate_areas.map((candidate) => {
  const boundary = boundaryByAreaId.get(candidate.id);
  const review = readinessByAreaId.get(candidate.id);
  const score = scoreByAreaId.get(candidate.id);
  const signal = signalByAreaId.get(candidate.id);
  const blockerCodes = review?.blockers ?? score?.blockers ?? [];
  const blockerLabels = review?.blocker_labels ?? score?.blocker_labels ?? [];
  const primaryBlockerType = getPrimaryBlockerType({
    boundary,
    review,
    score,
    signal
  });

  return {
    area_id: candidate.id,
    area_name: review?.area_name ?? candidate.name,
    county_or_local_authority: candidate.county_or_local_authority,
    priority: candidate.priority,
    status: review?.eligible_for_score_prep
      ? "score_ready_for_review"
      : "blocked",
    primary_blocker_type: primaryBlockerType,
    published_to_map: publishedAreaIds.has(candidate.id),
    publication_status: publishedAreaIds.has(candidate.id)
      ? review?.eligible_for_score_prep
        ? "published_candidate_score_for_review"
        : "published_blocked_context"
      : "not_map_published",
    next_action: getNextAction(primaryBlockerType),
    boundary_status: boundary?.status ?? "missing_boundary_selection",
    fallback_reason: boundary?.fallback_reason ?? null,
    score_prep_status: score?.score_prep_status ?? "missing_score_prep",
    old_new_mapping_status:
      signal?.old_new_mapping_status ??
      review?.old_new_mapping_status ??
      "missing_old_new_mapping_status",
    old_new_mapping_review_required:
      signal?.old_new_mapping_review_required ??
      review?.old_new_mapping_review_required ??
      null,
    source_geography_2025: signal?.source_geography_2025 ?? null,
    source_geography_cjq06: signal?.source_geography_cjq06 ?? null,
    denominator_population: review?.denominator_population ?? null,
    display_overlap_percent: review?.display_overlap_percent ?? null,
    source_overlap_percent: review?.source_overlap_percent ?? null,
    candidate_crime_rate_per_1000_residents:
      review?.candidate_crime_rate_per_1000_residents ?? null,
    candidate_crime_rate_signal: review?.candidate_crime_rate_signal ?? null,
    candidate_score: score?.candidate_score ?? null,
    blockers: blockerCodes.map((code, index) => ({
      code,
      label: blockerLabels[index] ?? getBlockerLabel(code),
      category: getBlockerCategory(code)
    })),
    production_ready: false
  };
});

const blockerCategories = summarizeBlockerCategories(areas);
const nextActionQueue = buildNextActionQueue(areas);
const output = {
  version: "gda_blocker_audit_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  active_mainline: "gda_data_admission_hardening",
  mainline_progress: {
    step: 1,
    total_steps: 5,
    status: "complete",
    next_step: "import_or_prepare_fallback_display_boundaries"
  },
  source_inputs: {
    candidates: "data/seed/gda-expansion-candidates.json",
    boundary_selection: "data/processed/gda-display-boundary-selection.json",
    scoring_readiness: "data/processed/gda-scoring-readiness.json",
    score_prep: "data/processed/gda-score-prep.json",
    crime_signals: "data/processed/gda-cjq06-area-crime-signals.json",
    publication_qa: "data/processed/gda-map-publication-qa.json"
  },
  summary: {
    total_candidate_count: areas.length,
    score_ready_count: areas.filter((area) => area.status === "score_ready_for_review")
      .length,
    blocked_count: areas.filter((area) => area.status === "blocked").length,
    fallback_boundary_blocked_count: areas.filter(
      (area) => area.primary_blocker_type === "fallback_boundary"
    ).length,
    garda_mapping_review_blocked_count: areas.filter(
      (area) => area.primary_blocker_type === "garda_mapping_review"
    ).length,
    map_published_count: areas.filter((area) => area.published_to_map).length,
    not_map_published_count: areas.filter((area) => !area.published_to_map).length
  },
  blocker_categories: blockerCategories,
  next_action_queue: nextActionQueue,
  areas
};

writeJson(outputPath, output);

console.log(
  `Audited ${output.summary.total_candidate_count} GDA candidates: ${output.summary.score_ready_count} ready, ${output.summary.blocked_count} blocked.`
);
console.log(
  `${output.summary.fallback_boundary_blocked_count} need fallback boundaries; ${output.summary.garda_mapping_review_blocked_count} need Garda mapping review.`
);

function readPublishedAreaIds() {
  const currentAreas = readJson(
    new URL("../data/runtime/areas.current.json", import.meta.url)
  );

  return currentAreas.features
    .filter((feature) => feature.properties.coverage_scope === "greater_dublin_area")
    .map((feature) => feature.properties.id);
}

function getPrimaryBlockerType({ boundary, review, score, signal }) {
  if (review?.eligible_for_score_prep || score?.score_prep_status === "candidate_score_ready_for_review") {
    return "score_ready";
  }

  if (
    boundary?.status === "needs_fallback_boundary" &&
    review?.blockers?.includes("pending_fallback_display_boundary")
  ) {
    return "fallback_boundary";
  }

  if (
    signal?.old_new_mapping_review_required === true ||
    review?.blockers?.includes("combined_2025_division_requires_manual_old_cjq06_review") ||
    review?.blockers?.includes("not_computable_missing_old_to_new_garda_mapping")
  ) {
    return "garda_mapping_review";
  }

  if (review?.blockers?.some((blocker) => blocker.includes("denominator"))) {
    return "denominator_or_population";
  }

  if (review?.blockers?.some((blocker) => blocker.includes("overlap"))) {
    return "overlap_quality";
  }

  return "unknown_blocker";
}

function getNextAction(primaryBlockerType) {
  switch (primaryBlockerType) {
    case "score_ready":
      return "Keep available for user acceptance testing; no blocker action required in this mainline.";
    case "fallback_boundary":
      return "Find or prepare a reviewed fallback display boundary, then rebuild GDA denominator and overlaps.";
    case "garda_mapping_review":
      return "Review old CJQ06 Garda Division to Garda 2025 combined-division mapping before allowing score readiness.";
    case "denominator_or_population":
      return "Rebuild SAPS denominator overlap and inspect population threshold.";
    case "overlap_quality":
      return "Inspect display/Garda overlap and decide whether geometry needs refinement.";
    default:
      return "Inspect source rows manually before changing score readiness.";
  }
}

function summarizeBlockerCategories(areas) {
  const counts = new Map();

  for (const area of areas) {
    for (const blocker of area.blockers) {
      const current = counts.get(blocker.category) ?? {
        category: blocker.category,
        count: 0,
        blocker_codes: new Set(),
        area_ids: new Set()
      };
      current.count += 1;
      current.blocker_codes.add(blocker.code);
      current.area_ids.add(area.area_id);
      counts.set(blocker.category, current);
    }
  }

  return [...counts.values()]
    .map((row) => ({
      category: row.category,
      count: row.count,
      blocker_codes: [...row.blocker_codes].sort(),
      area_ids: [...row.area_ids].sort()
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

function buildNextActionQueue(areas) {
  return [
    {
      step: 2,
      action: "fallback_display_boundaries",
      area_ids: areas
        .filter((area) => area.primary_blocker_type === "fallback_boundary")
        .map((area) => area.area_id),
      expected_outcome:
        "Four unpublished Dublin-suburb GDA candidates gain display boundaries and can enter denominator/overlap rebuild."
    },
    {
      step: 4,
      action: "old_new_garda_mapping_review",
      area_ids: areas
        .filter((area) => area.primary_blocker_type === "garda_mapping_review")
        .map((area) => area.area_id),
      expected_outcome:
        "Kildare, Meath, and Wicklow candidates can move from blocked context to score-prep review if mapping is accepted."
    }
  ];
}

function getBlockerCategory(code) {
  if (code.includes("fallback") || code.includes("boundary")) {
    return "boundary";
  }
  if (code.includes("mapping") || code.includes("division")) {
    return "garda_mapping";
  }
  if (code.includes("denominator") || code.includes("population")) {
    return "population_denominator";
  }
  if (code.includes("overlap")) {
    return "overlap";
  }
  if (code.includes("crime_rate") || code.includes("signal")) {
    return "crime_signal";
  }
  return "other";
}

function getBlockerLabel(code) {
  return code.replace(/_/g, " ");
}

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
