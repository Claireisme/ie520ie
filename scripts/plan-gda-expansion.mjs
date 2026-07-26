import fs from "node:fs";

const inputPath = new URL(
  "../data/seed/gda-expansion-candidates.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/gda-expansion-plan.json",
  import.meta.url
);

const allowedStatuses = new Set([
  "source_review",
  "display_ready",
  "denominator_ready",
  "crime_signal_ready",
  "score_calibration_ready",
  "v1_review_ready",
  "blocked"
]);

const requiredStrictScope = [
  "Dublin City",
  "Fingal",
  "South Dublin",
  "Dun Laoghaire-Rathdown",
  "Kildare",
  "Meath",
  "Wicklow"
];

const planSeed = JSON.parse(fs.readFileSync(inputPath, "utf8"));

validatePlanSeed(planSeed);

const candidates = planSeed.candidate_areas.map((candidate) => ({
  ...candidate,
  production_ready: false,
  readiness_stage: candidate.status,
  gating_status:
    candidate.status === "v1_review_ready"
      ? "ready_for_manual_v1_review"
      : "not_ready_for_public_score_expansion",
  required_next_gate: nextGateForStatus(candidate.status),
  blockers: blockersForStatus(candidate.status)
}));

const summaryByAuthority = new Map(
  planSeed.scope.strict_counties_and_local_authorities.map((authority) => [
    authority,
    {
      county_or_local_authority: authority,
      candidate_count: 0,
      priority_1_count: 0,
      priority_2_count: 0,
      display_ready_count: 0,
      v1_review_ready_count: 0
    }
  ])
);

for (const candidate of candidates) {
  const key = candidate.county_or_local_authority;
  const existing = summaryByAuthority.get(key);

  if (!existing) {
    throw new Error(`Missing summary bucket for ${key}.`);
  }

  existing.candidate_count += 1;

  if (candidate.priority === 1) {
    existing.priority_1_count += 1;
  }

  if (candidate.priority === 2) {
    existing.priority_2_count += 1;
  }

  if (candidate.status !== "source_review" && candidate.status !== "blocked") {
    existing.display_ready_count += 1;
  }

  if (candidate.status === "v1_review_ready") {
    existing.v1_review_ready_count += 1;
  }

}

const output = {
  version: "gda_expansion_plan_v1",
  generated_at: new Date().toISOString(),
  source_seed: "data/seed/gda-expansion-candidates.json",
  production_ready: false,
  expansion_status: "planning_only_not_map_published",
  scope: planSeed.scope,
  readiness_policy: planSeed.readiness_policy,
  summary: {
    strict_scope_authority_count:
      planSeed.scope.strict_counties_and_local_authorities.length,
    candidate_area_count: candidates.length,
    priority_1_count: candidates.filter((candidate) => candidate.priority === 1)
      .length,
    priority_2_count: candidates.filter((candidate) => candidate.priority === 2)
      .length,
    display_ready_count: candidates.filter(
      (candidate) =>
        candidate.status !== "source_review" && candidate.status !== "blocked"
    ).length,
    v1_review_ready_count: candidates.filter(
      (candidate) => candidate.status === "v1_review_ready"
    ).length,
    later_commuter_belt_candidate_count:
      planSeed.later_commuter_belt_candidates.length
  },
  summary_by_authority: [...summaryByAuthority.values()].sort((first, second) =>
    first.county_or_local_authority.localeCompare(second.county_or_local_authority)
  ),
  candidate_areas: candidates,
  later_commuter_belt_candidates: planSeed.later_commuter_belt_candidates.map(
    (candidate) => ({
      ...candidate,
      expansion_status: "outside_strict_gda_scope"
    })
  ),
  implementation_sequence: [
    {
      step: 1,
      id: "validate_gda_candidate_queue",
      status: "complete",
      output: "data/processed/gda-expansion-plan.json"
    },
    {
      step: 2,
      id: "select_and_cache_gda_display_boundaries",
      status: "next",
      output: "data/raw/boundaries/gda-display-boundaries.geojson"
    },
    {
      step: 3,
      id: "expand_small_area_and_garda_boundary_bbox",
      status: "pending",
      output:
        "data/raw/boundaries/small-area-2022-gda-bbox.geojson and data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson"
    },
    {
      step: 4,
      id: "rebuild_denominators_and_overlaps_for_gda",
      status: "pending",
      output:
        "data/processed/area-denominators.json, small-area-display-overlaps.json, garda-division-display-overlaps.json"
    },
    {
      step: 5,
      id: "rebuild_cjq06_signals_readiness_scores_and_explanations",
      status: "pending",
      output:
        "area-crime-signals.json, scoring-readiness.json, areas.current.json"
    },
    {
      step: 6,
      id: "publish_gda_map_layer_after_qa",
      status: "pending",
      output: "public Web/API GDA coverage"
    }
  ],
  next_action:
    "Select and cache a reviewed GDA display boundary source before changing the public map."
};

fs.mkdirSync(new URL("../data/processed/", import.meta.url), {
  recursive: true
});
fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

console.log(
  `Planned ${output.summary.candidate_area_count} GDA candidate areas across ${output.summary.strict_scope_authority_count} authorities.`
);
console.log(`Next action: ${output.next_action}`);

function validatePlanSeed(seed) {
  if (seed.version !== "gda_expansion_candidates_v1") {
    throw new Error("GDA expansion seed has an unsupported version.");
  }

  if (!Array.isArray(seed.scope?.strict_counties_and_local_authorities)) {
    throw new Error("GDA expansion seed is missing strict scope authorities.");
  }

  const scope = new Set(seed.scope.strict_counties_and_local_authorities);

  for (const authority of requiredStrictScope) {
    if (!scope.has(authority)) {
      throw new Error(`GDA strict scope is missing ${authority}.`);
    }
  }

  if (scope.has("Louth")) {
    throw new Error("Louth must not be included in the strict GDA scope.");
  }

  assertArray(seed.candidate_areas, "candidate_areas");
  assertArray(seed.later_commuter_belt_candidates, "later_commuter_belt_candidates");

  const ids = new Set();

  for (const candidate of seed.candidate_areas) {
    for (const property of [
      "id",
      "name",
      "county_or_local_authority",
      "suggested_display_unit",
      "priority",
      "status"
    ]) {
      if (!(property in candidate)) {
        throw new Error(`GDA candidate is missing required property: ${property}`);
      }
    }

    if (ids.has(candidate.id)) {
      throw new Error(`Duplicate GDA candidate id: ${candidate.id}`);
    }

    ids.add(candidate.id);

    if (!scope.has(candidate.county_or_local_authority)) {
      throw new Error(
        `GDA candidate ${candidate.id} uses an authority outside strict GDA scope.`
      );
    }

    if (![1, 2, 3].includes(candidate.priority)) {
      throw new Error(`GDA candidate ${candidate.id} has invalid priority.`);
    }

    if (!allowedStatuses.has(candidate.status)) {
      throw new Error(`GDA candidate ${candidate.id} has invalid status.`);
    }
  }

  for (const candidate of seed.later_commuter_belt_candidates) {
    if (!candidate.id || !candidate.name || !candidate.county_or_local_authority) {
      throw new Error("Later commuter-belt candidate is missing required fields.");
    }

    if (scope.has(candidate.county_or_local_authority)) {
      throw new Error(
        `Later candidate ${candidate.id} is already inside strict GDA scope.`
      );
    }
  }
}

function nextGateForStatus(status) {
  switch (status) {
    case "source_review":
      return "select_and_cache_display_boundary";
    case "display_ready":
      return "join_population_denominator";
    case "denominator_ready":
      return "compute_garda_overlap_and_candidate_crime_signal";
    case "crime_signal_ready":
      return "evaluate_score_calibration_gate";
    case "score_calibration_ready":
      return "manual_v1_review";
    case "v1_review_ready":
      return "manual_legal_source_review_before_production";
    case "blocked":
      return "resolve_blocker_before_import";
    default:
      return "unknown";
  }
}

function blockersForStatus(status) {
  switch (status) {
    case "source_review":
      return [
        "display_boundary_source_not_selected",
        "boundary_license_not_confirmed",
        "population_denominator_not_joined",
        "garda_overlap_not_computed",
        "candidate_crime_rate_not_computed"
      ];
    case "display_ready":
      return [
        "population_denominator_not_joined",
        "garda_overlap_not_computed",
        "candidate_crime_rate_not_computed"
      ];
    case "denominator_ready":
      return ["garda_overlap_not_computed", "candidate_crime_rate_not_computed"];
    case "crime_signal_ready":
      return ["score_calibration_gate_not_evaluated"];
    case "score_calibration_ready":
      return ["manual_v1_review_not_complete"];
    case "v1_review_ready":
      return ["production_legal_and_source_review_not_complete"];
    case "blocked":
      return ["manual_resolution_required"];
    default:
      return ["unknown_status"];
  }
}

function assertArray(value, label) {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array.`);
  }
}
