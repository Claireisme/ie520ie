import fs from "node:fs";

const baselinePath = new URL(
  "../data/seed/areas.baseline-v0.generated.json",
  import.meta.url
);
const currentAreasPath = new URL("../data/runtime/areas.current.json", import.meta.url);
const scoringReadinessPath = new URL(
  "../data/processed/scoring-readiness.json",
  import.meta.url
);
const areaCrimeSignalsPath = new URL(
  "../data/processed/area-crime-signals.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/score-explanations.json",
  import.meta.url
);

const baseline = readJson(baselinePath);
const currentAreas = readJson(currentAreasPath);
const scoringReadiness = readJson(scoringReadinessPath);
const areaCrimeSignals = readJson(areaCrimeSignalsPath);

const baselineByAreaId = new Map(
  baseline.features.map((feature) => [feature.properties.id, feature.properties])
);
const readinessByAreaId = new Map(
  scoringReadiness.areas.map((area) => [area.area_id, area])
);
const crimeSignalByAreaId = new Map(
  areaCrimeSignals.areas.map((area) => [area.area_id, area])
);

const explanations = currentAreas.features.map((feature) => {
  const properties = feature.properties;
  const baselineProperties = baselineByAreaId.get(properties.id);
  const readiness = readinessByAreaId.get(properties.id);
  const crimeSignal = crimeSignalByAreaId.get(properties.id);
  const calibration = properties.candidate_score_calibration ?? null;
  const baselineScore = baselineProperties?.score ?? properties.score;
  const usedFeedback = properties.sources.includes("approved_user_feedback");
  const usedCandidateCrimeRate =
    properties.candidate_score_calibration_applied === true;
  const candidateDelta = calibration
    ? calibration.calibrated_score - calibration.previous_score
    : 0;
  const totalDeltaFromBaseline = properties.score - baselineScore;
  const blockedData = buildBlockedData(readiness, crimeSignal);
  const v1ReviewBlockers = buildV1ReviewBlockers(readiness);

  return {
    area_id: properties.id,
    area_name: properties.name,
    current_score: properties.score,
    baseline_score: baselineScore,
    total_delta_from_baseline: totalDeltaFromBaseline,
    score_reason: properties.score_reason ?? "unknown",
    production_ready: false,
    production_ready_label: "当前分数不是生产级官方安全评分",
    score_version: properties.score_version ?? "baseline_v0_prototype",
    score_production_status:
      properties.score_production_status ?? "prototype_not_production",
    eligible_for_v1_review: properties.eligible_for_v1_review === true,
    v1_readiness_status:
      properties.v1_readiness_status ??
      readiness?.v1_readiness_status ??
      "unknown",
    v1_readiness_label:
      properties.v1_readiness_label ??
      readiness?.v1_readiness_label ??
      "v1 复核状态未知",
    v1_review_blockers: v1ReviewBlockers,
    used_user_feedback: usedFeedback,
    approved_feedback_count: properties.approved_feedback_count ?? 0,
    used_candidate_crime_rate: usedCandidateCrimeRate,
    candidate_crime_rate_delta: candidateDelta,
    candidate_crime_rate_signal:
      calibration?.candidate_crime_rate_signal ??
      crimeSignal?.crime_rate_signal ??
      null,
    candidate_crime_rate_per_1000_residents:
      calibration?.candidate_crime_rate_per_1000_residents ??
      crimeSignal?.crime_rate ??
      null,
    candidate_crime_rate_production_ready: false,
    scoring_readiness_status:
      properties.scoring_readiness_status ?? readiness?.status ?? "unknown",
    scoring_readiness_label:
      properties.scoring_readiness_label ??
      readiness?.status_label ??
      "评分准入状态未知",
    blocked_data: blockedData,
    inputs: [
      {
        id: "baseline_v0",
        label: "Baseline v0",
        used: true,
        production_ready: false,
        contribution_label: `基础分 ${baselineScore}`
      },
      {
        id: "approved_user_feedback",
        label: "已审核用户反馈",
        used: usedFeedback,
        production_ready: false,
        contribution_label: usedFeedback
          ? `已纳入 ${properties.approved_feedback_count} 条审核反馈`
          : "未达到纳入条件"
      },
      {
        id: "candidate_crime_rate",
        label: "候选官方犯罪率",
        used: usedCandidateCrimeRate,
        production_ready: false,
        contribution_label: usedCandidateCrimeRate
          ? `校准 ${formatSigned(candidateDelta)} 分`
          : readiness?.status_label ?? "未通过评分准入"
      }
    ],
    summary_label: buildSummaryLabel({
      currentScore: properties.score,
      baselineScore,
      usedFeedback,
      usedCandidateCrimeRate,
      candidateDelta,
      blockedData,
      eligibleForV1Review: properties.eligible_for_v1_review === true,
      v1ReviewBlockers
    })
  };
});

const output = {
  version: "score_explanations_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  source_inputs: {
    current_areas: "data/runtime/areas.current.json",
    baseline_areas: "data/seed/areas.baseline-v0.generated.json",
    scoring_readiness: "data/processed/scoring-readiness.json",
    area_crime_signals: "data/processed/area-crime-signals.json"
  },
  summary: {
    total_area_count: explanations.length,
    candidate_crime_rate_used_count: explanations.filter(
      (area) => area.used_candidate_crime_rate
    ).length,
    user_feedback_used_count: explanations.filter((area) => area.used_user_feedback)
      .length,
    blocked_area_count: explanations.filter(
      (area) => area.blocked_data.length > 0
    ).length,
    v1_review_ready_count: explanations.filter((area) => area.eligible_for_v1_review)
      .length
  },
  areas: explanations
};

writeJson(outputPath, output);

console.log(
  `Built score explanations for ${explanations.length} areas: ${output.summary.candidate_crime_rate_used_count} candidate-calibrated, ${output.summary.blocked_area_count} with blocked data.`
);

function buildBlockedData(readiness, crimeSignal) {
  const blockers = readiness?.calibration_blockers ?? readiness?.blockers ?? [];

  return blockers.map((blocker) => ({
    code: blocker,
    label: getBlockerLabel(blocker),
    source_table_id: crimeSignal?.source_table_id ?? null,
    production_ready: false
  }));
}

function buildV1ReviewBlockers(readiness) {
  const blockers = readiness?.v1_review_blockers ?? readiness?.blockers ?? [];

  return blockers.map((blocker) => ({
    code: blocker,
    label: getBlockerLabel(blocker),
    production_ready: false
  }));
}

function buildSummaryLabel({
  currentScore,
  baselineScore,
  usedFeedback,
  usedCandidateCrimeRate,
  candidateDelta,
  blockedData,
  eligibleForV1Review,
  v1ReviewBlockers
}) {
  const parts = [`当前 ${currentScore} 分，baseline 为 ${baselineScore} 分`];

  if (usedFeedback) {
    parts.push("已纳入审核反馈");
  } else {
    parts.push("未纳入审核反馈");
  }

  if (usedCandidateCrimeRate) {
    parts.push(`候选犯罪率校准 ${formatSigned(candidateDelta)} 分`);
  } else if (blockedData.length > 0) {
    parts.push(`候选犯罪率被阻塞：${blockedData[0].label}`);
  } else {
    parts.push("候选犯罪率未参与校准");
  }

  if (eligibleForV1Review) {
    parts.push("v1 复核资料齐全");
  } else if (v1ReviewBlockers.length > 0) {
    parts.push(`v1 复核阻塞：${v1ReviewBlockers[0].label}`);
  }

  return `${parts.join("；")}。`;
}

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
      return "候选数据未通过评分解释审查";
  }
}

function formatSigned(value) {
  return value > 0 ? `+${value}` : `${value}`;
}

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
