import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";

import areaCrimeSignals from "@/data/processed/area-crime-signals.json";
import gdaAreaCrimeSignals from "@/data/processed/gda-cjq06-area-crime-signals.json";
import gdaScoreExplanations from "@/data/processed/gda-score-explanations.json";
import scoreExplanations from "@/data/processed/score-explanations.json";
import { dublinSafetyAreas, type SafetyAreaProperties } from "@/data/dublinSafetyAreas";
import { bboxIntersects, geometryBBox, type BBox } from "@/lib/geo/bbox";
import { pointInGeometry } from "@/lib/geo/pointInPolygon";
import { getSafetyLevel, type SafetyLevel } from "@/lib/safety/levels";

type AreaCrimeSignalRecord = {
  area_id: string;
  area_name: string;
  source_table_id: string;
  source_period: string[];
  source_geography: string;
  denominator_population: number | null;
  crime_count: number | null;
  apportioned_crime_count: number | null;
  crime_rate: number | null;
  crime_rate_signal: number | null;
  overlap_percent: number | null;
  source_overlap_percent: number | null;
  confidence: number;
  rate_status: string;
  relative_incident_index?: number;
  top_offence_groups?: OfficialAlertRecord[];
  official_alert_detail?: OfficialAlertDetail;
};

type GdaAreaCrimeSignalRecord = Omit<
  AreaCrimeSignalRecord,
  "source_geography" | "crime_count" | "overlap_percent"
> & {
  source_geography_2025: string | null;
  source_geography_cjq06: string | null;
  raw_source_incident_count: number | null;
  display_overlap_percent: number | null;
};

type ScoreExplanationRecord = NonNullable<SafetyAreaProperties["score_explanation"]>;

type OfficialAlertRecord = {
  rank?: number;
  offence_code: string;
  offence_label: string;
  offence_weight?: number;
  source_incident_count: number;
  source_share_percent?: number;
  apportioned_incident_count: number | null;
  apportioned_rate_per_1000_residents?: number | null;
  record_note: string;
};

type OfficialAlertTriggerReason = {
  code: string;
  label: string;
  value: number;
  threshold: number;
};

type OfficialAlertDetail = {
  status: "active" | "inactive";
  production_ready: boolean;
  source_table_id: string;
  source_table_label: string;
  source_period: string[];
  source_period_label: string;
  source_geography: string;
  display_area_id: string;
  display_area_name: string;
  geography_match_quality: string;
  trigger_reasons: OfficialAlertTriggerReason[];
  metrics: {
    division_raw_incident_count: number;
    division_weighted_incident_count: number;
    division_relative_incident_index: number;
    display_overlap_percent: number | null;
    source_overlap_percent: number | null;
    denominator_population: number | null;
    apportioned_incident_count: number | null;
    candidate_rate_per_1000_residents: number | null;
    candidate_rate_available: boolean;
  };
  records: OfficialAlertRecord[];
  interpretation: string;
  caveats: string[];
};

export type OfficialSafetyAlert = {
  status: "active";
  severity: "high" | "medium";
  title: string;
  summary: string;
  source_table_id: string;
  source_period: string[];
  source_period_label: string;
  source_geography: string;
  crime_rate_per_1000_residents: number | null;
  relative_incident_index: number | null;
  trigger_reasons: OfficialAlertTriggerReason[];
  metrics: OfficialAlertDetail["metrics"] | null;
  interpretation: string;
  records: OfficialAlertRecord[];
  production_ready: boolean;
  caveat: string;
  caveats: string[];
};

export type CandidateCrimeSignal = {
  status: "available" | "blocked";
  rate_status: string;
  rate_status_label: string;
  production_ready: boolean;
  source_table_id: string;
  source_period: string[];
  source_period_label: string;
  source_geography: string;
  denominator_population: number | null;
  crime_count: number | null;
  apportioned_crime_count: number | null;
  crime_rate_per_1000_residents: number | null;
  crime_rate_signal: number | null;
  display_overlap_percent: number | null;
  source_overlap_percent: number | null;
  confidence: number;
  official_records: OfficialAlertRecord[];
  note: string;
};

export type SafetyAreaApiProperties = SafetyAreaProperties & {
  level: SafetyLevel;
  color: string;
  candidate_crime_signal: CandidateCrimeSignal | null;
  official_alert: OfficialSafetyAlert | null;
};

type SafetyAreaGeometry = Polygon | MultiPolygon;

export type SafetyAreaApiFeature = Feature<SafetyAreaGeometry, SafetyAreaApiProperties>;

export type SafetyAreaApiFeatureCollection = FeatureCollection<
  SafetyAreaGeometry,
  SafetyAreaApiProperties
>;

export function getAreaFeatureCollection(
  features: Feature<SafetyAreaGeometry, SafetyAreaProperties>[] = dublinSafetyAreas.features
): SafetyAreaApiFeatureCollection {
  return {
    type: "FeatureCollection",
    features: features.map(enrichFeature)
  };
}

export function getAreasByBBox(
  bbox: BBox
): Feature<SafetyAreaGeometry, SafetyAreaProperties>[] {
  return dublinSafetyAreas.features.filter((feature) =>
    bboxIntersects(geometryBBox(feature.geometry), bbox)
  );
}

export function getAreaById(areaId: string): SafetyAreaApiFeature | null {
  return (
    getAreaFeatureCollection().features.find(
      (feature) => feature.properties.id === areaId
    ) ?? null
  );
}

export function findAreaByCoordinates(point: {
  lat: number;
  lon: number;
}): SafetyAreaApiFeature | null {
  const features = getAreaFeatureCollection().features;
  const priorityFeatures = [
    ...features.filter((feature) => feature.properties.type === "eircode_routing_key"),
    ...features.filter((feature) => feature.properties.type === "postal_district"),
    ...features.filter(
      (feature) =>
        feature.properties.type !== "eircode_routing_key" &&
        feature.properties.type !== "postal_district"
    )
  ];

  return (
    priorityFeatures.find((feature) =>
      pointInGeometry(point, feature.geometry)
    ) ?? null
  );
}

function enrichFeature(
  feature: Feature<SafetyAreaGeometry, SafetyAreaProperties>
): SafetyAreaApiFeature {
  const definition = getSafetyLevel(feature.properties.score);

  return {
    ...feature,
    properties: {
      ...feature.properties,
      level: definition.level,
      color: feature.properties.display_color ?? definition.color,
      candidate_crime_signal: getCandidateCrimeSignal(feature.properties.id),
      official_alert: getOfficialAlert(feature.properties.id),
      score_explanation: getScoreExplanation(feature.properties.id)
    }
  };
}

const crimeSignalByAreaId = new Map(
  [
    ...(areaCrimeSignals.areas as AreaCrimeSignalRecord[]),
    ...(gdaAreaCrimeSignals.areas as GdaAreaCrimeSignalRecord[]).map(normalizeGdaSignal)
  ].map((signal) => [
    signal.area_id,
    signal
  ])
);

const scoreExplanationByAreaId = new Map(
  [
    ...(scoreExplanations.areas as ScoreExplanationRecord[]),
    ...(gdaScoreExplanations.areas as GdaScoreExplanationRecord[]).map(
      normalizeGdaExplanation
    )
  ].map((explanation) => [
    explanation.area_id,
    explanation
  ])
);

function getScoreExplanation(areaId: string): ScoreExplanationRecord | undefined {
  return scoreExplanationByAreaId.get(areaId);
}

function getOfficialAlert(areaId: string): OfficialSafetyAlert | null {
  const signal = crimeSignalByAreaId.get(areaId);

  if (!signal) {
    return null;
  }

  const highRate =
    typeof signal.crime_rate === "number" && signal.crime_rate >= 50;
  const highRelativeIndex =
    typeof signal.relative_incident_index === "number" &&
    signal.relative_incident_index >= 90;

  if (!highRate && !highRelativeIndex) {
    return null;
  }

  const severity = highRate || signal.relative_incident_index === 100 ? "high" : "medium";
  const reason = highRate
    ? `候选每千人犯罪率 ${signal.crime_rate}`
    : `Garda Division 相对事件指数 ${signal.relative_incident_index}`;

  const detail = signal.official_alert_detail;

  return {
    status: "active",
    severity,
    title: `${signal.area_name} 官方汇总风险提示`,
    summary: detail?.interpretation ?? `${reason}，建议查看官方汇总 offence 记录。`,
    source_table_id: signal.source_table_id,
    source_period: signal.source_period,
    source_period_label: formatPeriod(signal.source_period),
    source_geography: signal.source_geography,
    crime_rate_per_1000_residents: signal.crime_rate,
    relative_incident_index: signal.relative_incident_index ?? null,
    trigger_reasons: detail?.trigger_reasons ?? [
      {
        code: highRate ? "candidate_rate_high" : "division_relative_index_high",
        label: reason,
        value: highRate ? signal.crime_rate ?? 0 : signal.relative_incident_index ?? 0,
        threshold: highRate ? 50 : 90
      }
    ],
    metrics: detail?.metrics ?? null,
    interpretation:
      detail?.interpretation ??
      "该区域对应的官方 Garda Division 聚合记录达到当前警报阈值。",
    records: detail?.records ?? signal.top_offence_groups ?? [],
    production_ready: detail?.production_ready ?? false,
    caveat:
      detail?.caveats?.[0] ??
      "该警报来自 CSO CJQ06 Garda Division 聚合数据和原型区域映射，不代表具体街道或实时事件。",
    caveats: detail?.caveats ?? [
      "该警报来自 CSO CJQ06 Garda Division 聚合数据和原型区域映射，不代表具体街道或实时事件。"
    ]
  };
}

function getCandidateCrimeSignal(areaId: string): CandidateCrimeSignal | null {
  const signal = crimeSignalByAreaId.get(areaId);

  if (!signal) {
    return null;
  }

  const available =
    signal.rate_status === "computed_candidate_per_1000_residents_not_production" &&
    typeof signal.crime_rate === "number";

  return {
    status: available ? "available" : "blocked",
    rate_status: signal.rate_status,
    rate_status_label: getRateStatusLabel(signal.rate_status),
    production_ready: false,
    source_table_id: signal.source_table_id,
    source_period: signal.source_period,
    source_period_label: formatPeriod(signal.source_period),
    source_geography: signal.source_geography,
    denominator_population: signal.denominator_population,
    crime_count: signal.crime_count,
    apportioned_crime_count: signal.apportioned_crime_count,
    crime_rate_per_1000_residents: signal.crime_rate,
    crime_rate_signal: signal.crime_rate_signal,
    display_overlap_percent: signal.overlap_percent,
    source_overlap_percent: signal.source_overlap_percent,
    confidence: signal.confidence,
    official_records: signal.top_offence_groups ?? [],
    note: available
      ? "候选犯罪率本身仅描述数据管线结果；是否影响主评分由评分准入层单独决定。"
      : "该区域暂未通过候选犯罪率计算条件，地图主评分继续使用当前 baseline 分数。"
  };
}

function formatPeriod(periods: string[]): string {
  if (periods.length === 0) {
    return "Unknown";
  }

  if (periods.length === 1) {
    return periods[0];
  }

  return `${periods[0]}-${periods[periods.length - 1]}`;
}

function getRateStatusLabel(status: string): string {
  switch (status) {
    case "computed_candidate_per_1000_residents_not_production":
      return "候选每千人犯罪率，未用于生产评分";
    case "blocked_unresolved_old_to_new_division_mapping":
      return "旧 Garda 分区尚未映射到当前 2025 分区";
    case "blocked_candidate_mapping_conflicts_with_primary_2025_overlap":
      return "候选映射与当前 2025 主覆盖分区冲突";
    case "blocked_area_split_across_2025_divisions":
      return "区域跨多个 2025 Garda 分区，需人工审查";
    case "computed_candidate_requires_manual_mapping_review_not_production":
      return "候选率已计算，但旧/新 Garda 映射需人工复核";
    case "pending_fallback_display_boundary":
      return "等待 fallback 展示边界";
    case "not_computable_pending_denominator":
      return "人口 denominator 尚未准备好";
    case "not_computable_pending_garda_overlap":
      return "Garda overlap 尚未准备好";
    case "not_computable_source_overlap_below_threshold":
      return "来源 Garda 分区覆盖比例过低";
    default:
      return "候选犯罪率暂不可用";
  }
}

function normalizeGdaSignal(signal: GdaAreaCrimeSignalRecord): AreaCrimeSignalRecord {
  return {
    ...signal,
    source_geography:
      signal.source_geography_cjq06 ?? signal.source_geography_2025 ?? "GDA review pending",
    crime_count: signal.raw_source_incident_count,
    overlap_percent: signal.display_overlap_percent,
    official_alert_detail: signal.official_alert_detail
  };
}

type GdaScoreExplanationRecord = {
  area_id: string;
  area_name: string;
  production_ready: boolean;
  candidate_score: number | null;
  score_prep_status: string;
  used_cjq06_candidate_signal: boolean;
  source_summary: {
    denominator_population: number | null;
  };
  blocked_data: ScoreExplanationRecord["blocked_data"];
  summary_label: string;
};

function normalizeGdaExplanation(
  explanation: GdaScoreExplanationRecord
): ScoreExplanationRecord {
  const score = explanation.candidate_score ?? 50;

  return {
    area_id: explanation.area_id,
    area_name: explanation.area_name,
    current_score: score,
    baseline_score: score,
    total_delta_from_baseline: 0,
    score_reason: explanation.score_prep_status,
    production_ready: false,
    production_ready_label: "GDA 当前为非生产级原型图层",
    score_version:
      explanation.candidate_score === null
        ? "gda_context_boundary_only"
        : "gda_cjq06_candidate_review",
    score_production_status: "gda_prototype_not_production",
    eligible_for_v1_review: explanation.candidate_score !== null,
    v1_readiness_status:
      explanation.candidate_score === null ? "blocked" : "gda_candidate_review_ready",
    v1_readiness_label:
      explanation.candidate_score === null
        ? "GDA 候选分数仍被阻塞"
        : "GDA 候选分数资料可进入人工复核",
    v1_review_blockers: explanation.blocked_data,
    used_user_feedback: false,
    approved_feedback_count: 0,
    used_candidate_crime_rate: explanation.used_cjq06_candidate_signal,
    candidate_crime_rate_delta: 0,
    candidate_crime_rate_signal: explanation.candidate_score,
    candidate_crime_rate_per_1000_residents:
      explanation.source_summary.denominator_population === null ? null : null,
    candidate_crime_rate_production_ready: false,
    scoring_readiness_status: explanation.score_prep_status,
    scoring_readiness_label:
      explanation.candidate_score === null
        ? "GDA 候选评分暂未通过准入"
        : "GDA 候选评分可复核",
    blocked_data: explanation.blocked_data,
    inputs: [
      {
        id: "gda_cjq06_candidate_signal",
        label: "GDA CJQ06 候选信号",
        used: explanation.used_cjq06_candidate_signal,
        production_ready: false,
        contribution_label:
          explanation.candidate_score === null
            ? "候选分暂未通过准入"
            : `候选分 ${explanation.candidate_score}`
      }
    ],
    summary_label: explanation.summary_label
  };
}
