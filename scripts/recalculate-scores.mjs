import crypto from "node:crypto";
import fs from "node:fs";

const baselinePath = new URL(
  "../data/seed/areas.baseline-v0.generated.json",
  import.meta.url
);
const feedbackPath = new URL("../data/runtime/user-feedback.json", import.meta.url);
const configPath = new URL("../data/seed/scoring-config.json", import.meta.url);
const scoringReadinessPath = new URL(
  "../data/processed/scoring-readiness.json",
  import.meta.url
);
const currentAreasPath = new URL("../data/runtime/areas.current.json", import.meta.url);
const scoreHistoryPath = new URL("../data/runtime/score-history.json", import.meta.url);
const layerVersionsPath = new URL(
  "../data/runtime/map-layer-versions.json",
  import.meta.url
);

const baseline = readJson(baselinePath);
const feedback = readJson(feedbackPath);
const config = readJson(configPath);
const scoringReadiness = safeReadJson(scoringReadinessPath, { areas: [] });
const previousCurrent = safeReadJson(currentAreasPath, baseline);
const scoreHistory = safeReadJson(scoreHistoryPath, []);
const layerVersions = safeReadJson(layerVersionsPath, []);
const previousScoreByAreaId = new Map(
  previousCurrent.features.map((feature) => [
    feature.properties.id,
    feature.properties.score
  ])
);

const approvedFeedbackByAreaId = new Map();
const scoringReadinessByAreaId = new Map(
  scoringReadiness.areas.map((area) => [area.area_id, area])
);

for (const item of feedback) {
  if (item.status !== "approved") {
    continue;
  }

  const bucket = approvedFeedbackByAreaId.get(item.area_id) ?? [];
  bucket.push(item);
  approvedFeedbackByAreaId.set(item.area_id, bucket);
}

const recalculated = {
  ...baseline,
  features: baseline.features.map((feature) => {
    const areaId = feature.properties.id;
    const approved = approvedFeedbackByAreaId.get(areaId) ?? [];
    const readiness = scoringReadinessByAreaId.get(areaId);

    if (approved.length < config.minApprovedFeedbackPerArea) {
      return applyCandidateCalibration(
        {
          ...feature,
          properties: {
            ...feature.properties,
            score_reason:
              approved.length > 0
                ? "insufficient_approved_feedback"
                : "baseline_v0"
          }
        },
        readiness
      );
    }

    const baselineScore = feature.properties.score;
    const filtered = approved.filter(
      (item) =>
        Math.abs(item.rating - baselineScore) <= config.outlierClampDistance
    );

    if (filtered.length < config.minApprovedFeedbackPerArea) {
      return applyCandidateCalibration(
        {
          ...feature,
          properties: {
            ...feature.properties,
            score_reason: "feedback_filtered_as_outliers"
          }
        },
        readiness
      );
    }

    const weightedFeedbackAverage = weightedAverage(filtered);
    const blendedScore = Math.round(
      baselineScore * config.baselineWeight +
        weightedFeedbackAverage * config.approvedFeedbackWeight
    );
    const maxUp = baselineScore + config.maxFeedbackShift;
    const maxDown = baselineScore - config.maxFeedbackShift;
    const score = Math.max(maxDown, Math.min(maxUp, blendedScore));
    const confidence = Math.min(
      config.maxConfidence,
      Number(
        (
          feature.properties.confidence +
          filtered.length * config.confidenceBoostPerApprovedFeedback
        ).toFixed(2)
      )
    );

    return applyCandidateCalibration(
      {
        ...feature,
        properties: {
          ...feature.properties,
          score,
          confidence,
          updated_at: "2026-07-24",
          sources: [
            ...new Set([...feature.properties.sources, "approved_user_feedback"])
          ],
          score_reason: "baseline_plus_approved_feedback",
          approved_feedback_count: filtered.length
        }
      },
      readiness
    );
  })
};

function applyCandidateCalibration(feature, readiness) {
  if (!readiness?.eligible_for_score_calibration) {
    return {
      ...feature,
      properties: {
        ...feature.properties,
        score_version: "baseline_v0_prototype",
        score_production_status: "prototype_not_production",
        eligible_for_v1_review: false,
        v1_readiness_status: readiness?.v1_readiness_status ?? "blocked",
        v1_readiness_label:
          readiness?.v1_readiness_label ?? "候选评分准入结果不足",
        v1_review_blockers: readiness?.v1_review_blockers ?? readiness?.blockers ?? [],
        scoring_readiness_status: readiness?.status ?? "missing_scoring_readiness",
        scoring_readiness_label:
          readiness?.status_label ?? "缺少候选评分准入结果",
        candidate_score_calibration_applied: false
      }
    };
  }

  const signal = readiness.candidate_crime_rate_signal;

  if (typeof signal !== "number") {
    return {
      ...feature,
      properties: {
        ...feature.properties,
        score_version: "baseline_v0_prototype",
        score_production_status: "prototype_not_production",
        eligible_for_v1_review: false,
        v1_readiness_status: "blocked",
        v1_readiness_label: "缺少候选犯罪率安全信号",
        v1_review_blockers: ["missing_candidate_crime_rate_signal"],
        scoring_readiness_status: "blocked",
        scoring_readiness_label: "缺少候选犯罪率安全信号",
        candidate_score_calibration_applied: false
      }
    };
  }

  const baseScore = feature.properties.score;
  const blendedScore = Math.round(
    baseScore * config.candidateBaselineOrFeedbackWeight +
      signal * config.candidateCrimeSignalWeight
  );
  const maxUp = baseScore + config.maxCandidateScoreShift;
  const maxDown = baseScore - config.maxCandidateScoreShift;
  const calibratedScore = Math.max(maxDown, Math.min(maxUp, blendedScore));
  const changed = calibratedScore !== baseScore;

  return {
    ...feature,
    properties: {
      ...feature.properties,
      score: calibratedScore,
      confidence: Math.min(
        config.maxConfidence,
        Number((feature.properties.confidence + 0.02).toFixed(2))
      ),
      updated_at: changed ? "2026-07-24" : feature.properties.updated_at,
      sources: [
        ...new Set([...feature.properties.sources, "candidate_crime_rate_calibration"])
      ],
      score_reason: `${feature.properties.score_reason}_candidate_crime_calibrated`,
      score_version: readiness.eligible_for_v1_review
        ? "baseline_v0_candidate_v1_review"
        : "baseline_v0_candidate_calibrated",
      score_production_status: readiness.eligible_for_v1_review
        ? "v1_review_candidate_not_production"
        : "prototype_not_production",
      eligible_for_v1_review: readiness.eligible_for_v1_review,
      v1_readiness_status: readiness.v1_readiness_status,
      v1_readiness_label: readiness.v1_readiness_label,
      v1_review_blockers: readiness.v1_review_blockers,
      scoring_readiness_status: readiness.status,
      scoring_readiness_label: readiness.status_label,
      candidate_score_calibration_applied: true,
      candidate_score_calibration: {
        previous_score: baseScore,
        calibrated_score: calibratedScore,
        candidate_crime_rate_signal: signal,
        candidate_crime_rate_per_1000_residents:
          readiness.candidate_crime_rate_per_1000_residents,
        max_shift: config.maxCandidateScoreShift,
        candidate_weight: config.candidateCrimeSignalWeight,
        eligible_for_v1_review: readiness.eligible_for_v1_review,
        v1_readiness_status: readiness.v1_readiness_status,
        production_ready: false
      }
    }
  };
}

const timestamp = new Date().toISOString();

for (const feature of recalculated.features) {
  const areaId = feature.properties.id;
  const previousScore = previousScoreByAreaId.get(areaId);

  if (previousScore !== feature.properties.score) {
    scoreHistory.push({
      id: crypto.randomUUID(),
      area_id: areaId,
      score: feature.properties.score,
      level: feature.properties.level,
      confidence: feature.properties.confidence,
      reason: feature.properties.score_reason ?? "score_recalculated",
      created_at: timestamp
    });
  }
}

const dataHash = crypto
  .createHash("sha256")
  .update(JSON.stringify(recalculated))
  .digest("hex");

layerVersions.push({
  id: crypto.randomUUID(),
  version: `runtime-${dataHash.slice(0, 12)}`,
  area_scope: "dublin_seed",
  data_hash: dataHash,
  generated_at: timestamp,
  expires_at: null,
  notes: "Generated by scripts/recalculate-scores.mjs"
});

writeJson(currentAreasPath, recalculated);
writeJson(scoreHistoryPath, scoreHistory);
writeJson(layerVersionsPath, layerVersions);

console.log(
  `Recalculated ${recalculated.features.length} areas with ${feedback.length} feedback records.`
);

function weightedAverage(items) {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);

  if (totalWeight === 0) {
    return 0;
  }

  return (
    items.reduce((sum, item) => sum + item.rating * item.weight, 0) /
    totalWeight
  );
}

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function safeReadJson(fileUrl, fallback) {
  try {
    return readJson(fileUrl);
  } catch {
    return fallback;
  }
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
