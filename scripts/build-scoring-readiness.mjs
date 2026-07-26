import fs from "node:fs";

const areaCrimeSignalsPath = new URL(
  "../data/processed/area-crime-signals.json",
  import.meta.url
);
const areaDenominatorsPath = new URL(
  "../data/processed/area-denominators.json",
  import.meta.url
);
const gardaReviewPath = new URL(
  "../data/processed/garda-division-code-system-review.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/scoring-readiness.json",
  import.meta.url
);

const areaCrimeSignals = readJson(areaCrimeSignalsPath);
const areaDenominators = readJson(areaDenominatorsPath);
const gardaReview = readJson(gardaReviewPath);

const denominatorByAreaId = new Map(
  areaDenominators.areas.map((area) => [area.area_id, area])
);
const gardaReviewByAreaId = new Map(
  gardaReview.display_area_review.map((area) => [area.area_id, area])
);

const policy = {
  mode: "candidate_calibration_and_v1_review_gate",
  min_signal_confidence: 0.35,
  min_denominator_population: 10000,
  min_display_overlap_percent: 80,
  min_source_overlap_percent: 5,
  required_rate_status: "computed_candidate_per_1000_residents_not_production",
  required_denominator_status:
    "computed_from_saps_small_area_population_and_boundary_overlap",
  max_candidate_score_shift: 5,
  candidate_crime_signal_weight: 0.15,
  baseline_or_feedback_weight: 0.85,
  v1_review_requires_alert_detail: true,
  production_ready: false
};

const areas = areaCrimeSignals.areas.map((signal) => {
  const denominator = denominatorByAreaId.get(signal.area_id);
  const review = gardaReviewByAreaId.get(signal.area_id);
  const blockers = [];

  if (signal.rate_status !== policy.required_rate_status) {
    addBlocker(blockers, signal.rate_status);
  }

  if (typeof signal.crime_rate !== "number") {
    addBlocker(blockers, "missing_candidate_crime_rate");
  }

  if (typeof signal.crime_rate_signal !== "number") {
    addBlocker(blockers, "missing_candidate_crime_rate_signal");
  }

  if (signal.confidence < policy.min_signal_confidence) {
    addBlocker(blockers, "candidate_signal_confidence_below_threshold");
  }

  if (!denominator) {
    addBlocker(blockers, "missing_population_denominator");
  } else {
    if (
      denominator.denominator_status !== policy.required_denominator_status ||
      typeof denominator.resident_population !== "number"
    ) {
      addBlocker(blockers, "population_denominator_not_ready");
    }

    if (denominator.production_ready === true) {
      addBlocker(blockers, "unexpected_denominator_production_flag");
    }

    if (
      typeof denominator.resident_population === "number" &&
      denominator.resident_population < policy.min_denominator_population
    ) {
      addBlocker(blockers, "population_denominator_below_v1_threshold");
    }
  }

  if (!review) {
    addBlocker(blockers, "missing_garda_mapping_review");
  } else if (!review.safe_for_candidate_rate) {
    addBlocker(blockers, review.review_status);
  }

  if (typeof signal.source_overlap_percent !== "number") {
    addBlocker(blockers, "missing_source_overlap_percent");
  } else if (signal.source_overlap_percent < policy.min_source_overlap_percent) {
    addBlocker(blockers, "source_overlap_below_v1_threshold");
  }

  if (typeof signal.overlap_percent !== "number") {
    addBlocker(blockers, "missing_display_overlap_percent");
  } else if (signal.overlap_percent < policy.min_display_overlap_percent) {
    addBlocker(blockers, "display_overlap_below_v1_threshold");
  }

  if (policy.v1_review_requires_alert_detail && !signal.official_alert_detail) {
    addBlocker(blockers, "missing_official_alert_detail");
  }

  const calibrationBlockers = blockers.filter(isCalibrationBlocker);
  const eligible = calibrationBlockers.length === 0;
  const v1ReviewReady = blockers.length === 0;

  return {
    area_id: signal.area_id,
    area_name: signal.area_name,
    status: eligible ? "eligible_candidate_calibration" : "blocked",
    eligible_for_score_calibration: eligible,
    eligible_for_v1_review: v1ReviewReady,
    v1_readiness_status: v1ReviewReady
      ? "v1_review_ready"
      : eligible
        ? "candidate_calibration_only"
        : "blocked",
    production_ready: false,
    blockers,
    calibration_blockers: calibrationBlockers,
    v1_review_blockers: blockers,
    status_label: eligible
      ? v1ReviewReady
        ? "候选犯罪率可进入 v1 人工复核"
        : "候选犯罪率仅可小权重校准，暂未达到 v1 复核门槛"
      : getBlockerLabel(calibrationBlockers[0] ?? blockers[0]),
    v1_readiness_label: v1ReviewReady
      ? "v1 复核资料齐全，但仍需人工和法律/来源确认后才能生产化"
      : getBlockerLabel(blockers[0]),
    source_table_id: signal.source_table_id,
    source_period: signal.source_period,
    source_geography: signal.source_geography,
    denominator_population: signal.denominator_population,
    candidate_crime_rate_per_1000_residents: signal.crime_rate,
    candidate_crime_rate_signal: signal.crime_rate_signal,
    candidate_signal_confidence: signal.confidence,
    source_overlap_percent: signal.source_overlap_percent,
    display_overlap_percent: signal.overlap_percent,
    policy_applied: {
      max_candidate_score_shift: policy.max_candidate_score_shift,
      candidate_crime_signal_weight: policy.candidate_crime_signal_weight,
      baseline_or_feedback_weight: policy.baseline_or_feedback_weight,
      min_denominator_population: policy.min_denominator_population,
      min_display_overlap_percent: policy.min_display_overlap_percent,
      min_source_overlap_percent: policy.min_source_overlap_percent
    },
    note: eligible
      ? v1ReviewReady
        ? "该区域通过候选校准和 v1 复核资料门槛；仍非生产评分，需人工审查后才能发布为生产候选。"
        : "该区域通过候选准入，可对 baseline/反馈后分数做有限幅度校准；但暂未达到 v1 复核门槛。"
      : "该区域未通过候选准入，主评分继续忽略候选犯罪率。"
  };
});

const output = {
  version: "scoring_readiness_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  policy,
  source_inputs: {
    area_crime_signals: "data/processed/area-crime-signals.json",
    area_denominators: "data/processed/area-denominators.json",
    garda_division_code_system_review:
      "data/processed/garda-division-code-system-review.json"
  },
  summary: {
    total_area_count: areas.length,
    eligible_candidate_calibration_count: areas.filter(
      (area) => area.eligible_for_score_calibration
    ).length,
    v1_review_ready_count: areas.filter((area) => area.eligible_for_v1_review)
      .length,
    candidate_calibration_only_count: areas.filter(
      (area) =>
        area.eligible_for_score_calibration && !area.eligible_for_v1_review
    ).length,
    blocked_area_count: areas.filter(
      (area) => !area.eligible_for_score_calibration
    ).length
  },
  areas
};

writeJson(outputPath, output);

console.log(
  `Built scoring readiness for ${areas.length} areas: ${output.summary.eligible_candidate_calibration_count} eligible, ${output.summary.blocked_area_count} blocked.`
);

function getBlockerLabel(blocker) {
  switch (blocker) {
    case "blocked_unresolved_old_to_new_division_mapping":
      return "旧 Garda 分区尚未映射到当前 2025 分区";
    case "blocked_candidate_mapping_conflicts_with_primary_2025_overlap":
      return "候选映射与当前 2025 主覆盖分区冲突";
    case "blocked_area_split_across_2025_divisions":
      return "区域跨多个 2025 Garda 分区，需人工审查";
    case "missing_candidate_crime_rate":
      return "缺少候选每千人犯罪率";
    case "population_denominator_not_ready":
      return "人口基数尚未通过准入";
    case "missing_source_overlap_percent":
      return "缺少来源分区覆盖比例";
    case "missing_display_overlap_percent":
      return "缺少显示区域覆盖比例";
    case "source_overlap_below_v1_threshold":
      return "来源 Garda 分区覆盖比例低于 v1 复核门槛";
    case "display_overlap_below_v1_threshold":
      return "显示区域覆盖比例低于 v1 复核门槛";
    case "population_denominator_below_v1_threshold":
      return "人口基数低于 v1 复核门槛";
    case "missing_official_alert_detail":
      return "缺少官方警报解释明细";
    default:
      return "候选犯罪率暂未通过评分准入";
  }
}

function isCalibrationBlocker(blocker) {
  return ![
    "source_overlap_below_v1_threshold",
    "display_overlap_below_v1_threshold",
    "population_denominator_below_v1_threshold",
    "missing_official_alert_detail"
  ].includes(blocker);
}

function addBlocker(blockers, blocker) {
  if (!blockers.includes(blocker)) {
    blockers.push(blocker);
  }
}

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
