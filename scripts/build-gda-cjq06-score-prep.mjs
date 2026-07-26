import fs from "node:fs";

const divisionSignalsPath = new URL(
  "../data/processed/cjq06-division-crime-signals.json",
  import.meta.url
);
const denominatorsPath = new URL(
  "../data/processed/gda-area-denominators.json",
  import.meta.url
);
const gardaOverlapsPath = new URL(
  "../data/processed/gda-garda-division-display-overlaps.json",
  import.meta.url
);
const displayAreasPath = new URL(
  "../data/processed/gda-display-areas.wgs84.geojson",
  import.meta.url
);
const candidatesPath = new URL(
  "../data/seed/gda-expansion-candidates.json",
  import.meta.url
);
const mappingReviewPath = new URL(
  "../data/processed/gda-garda-mapping-review.json",
  import.meta.url
);
const signalsOutputPath = new URL(
  "../data/processed/gda-cjq06-area-crime-signals.json",
  import.meta.url
);
const readinessOutputPath = new URL(
  "../data/processed/gda-scoring-readiness.json",
  import.meta.url
);
const scoresOutputPath = new URL(
  "../data/processed/gda-score-prep.json",
  import.meta.url
);
const explanationsOutputPath = new URL(
  "../data/processed/gda-score-explanations.json",
  import.meta.url
);
const prepOutputPath = new URL(
  "../data/processed/gda-cjq06-score-prep.json",
  import.meta.url
);

const divisionSignals = readJson(divisionSignalsPath);
const denominators = readJson(denominatorsPath);
const gardaOverlaps = readJson(gardaOverlapsPath);
const displayAreas = readJson(displayAreasPath);
const candidates = readJson(candidatesPath);
const mappingReview = readJson(mappingReviewPath);

const policy = {
  mode: "gda_candidate_signal_and_score_prep_not_map_published",
  min_denominator_population: 10000,
  min_display_overlap_percent: 80,
  min_source_overlap_percent: 0.01,
  min_signal_confidence: 0.35,
  max_candidate_score_shift: 5,
  production_ready: false
};

const cjq06MappingByGarda2025Name = new Map(
  mappingReview.reviewed_mappings.map((mapping) => [
    mapping.garda_2025_name,
    {
      cjq06_code: mapping.cjq06_code,
      cjq06_name: mapping.cjq06_name,
      mapping_status: mapping.mapping_status,
      match_quality: mapping.match_quality,
      safe_for_candidate_rate: mapping.safe_for_candidate_rate,
      review_required: mapping.review_required,
      note: mapping.note
    }
  ])
);

const generatedAt = new Date().toISOString();
const denominatorByAreaId = new Map(
  denominators.areas.map((area) => [area.area_id, area])
);
const gardaOverlapByAreaId = new Map(
  gardaOverlaps.areas.map((area) => [area.area_id, area])
);
const displayAreaById = new Map(
  displayAreas.features.map((feature) => [feature.properties.id, feature])
);
const divisionSignalByCode = new Map(
  divisionSignals.divisions.map((division) => [
    division.garda_division_code,
    division
  ])
);

const areaSignals = candidates.candidate_areas.map((candidate) =>
  buildAreaSignal(candidate)
);
const readinessRows = areaSignals.map(buildReadinessRow);
const scoreRows = readinessRows.map(buildScoreRow);
const explanationRows = scoreRows.map(buildExplanationRow);

const signalsOutput = {
  version: "gda_cjq06_area_crime_signals_v1",
  generated_at: generatedAt,
  production_ready: false,
  import_source: "data/processed/cjq06-division-crime-signals.json",
  source_inputs: {
    denominators: "data/processed/gda-area-denominators.json",
    garda_overlaps: "data/processed/gda-garda-division-display-overlaps.json",
    display_areas: "data/processed/gda-display-areas.wgs84.geojson",
    gda_garda_mapping_review:
      "data/processed/gda-garda-mapping-review.json"
  },
  caveats: [
    "GDA CJQ06 signals are expansion-prep outputs and are not used by the public map yet.",
    "CJQ06 uses older Garda Division labels; 2025 combined divisions require manual review before scoring.",
    "Signals are official aggregate Garda Division statistics, not street-level or real-time incidents."
  ],
  summary: summarizeSignals(areaSignals),
  areas: areaSignals
};
const readinessOutput = {
  version: "gda_scoring_readiness_v1",
  generated_at: generatedAt,
  production_ready: false,
  policy,
  source_inputs: {
    gda_cjq06_area_crime_signals:
      "data/processed/gda-cjq06-area-crime-signals.json",
    gda_denominators: "data/processed/gda-area-denominators.json",
    gda_garda_overlaps: "data/processed/gda-garda-division-display-overlaps.json"
  },
  summary: summarizeReadiness(readinessRows),
  areas: readinessRows
};
const scoresOutput = {
  version: "gda_score_prep_v1",
  generated_at: generatedAt,
  production_ready: false,
  publication_status: "not_map_published",
  score_method:
    "Candidate score prep uses CJQ06-derived safety signal only when denominator, overlap, and old/new Garda mapping gates pass.",
  summary: summarizeScores(scoreRows),
  areas: scoreRows
};
const explanationsOutput = {
  version: "gda_score_explanations_v1",
  generated_at: generatedAt,
  production_ready: false,
  publication_status: "not_map_published",
  summary: summarizeExplanations(explanationRows),
  areas: explanationRows
};
const prepOutput = {
  version: "gda_cjq06_score_prep_v1",
  generated_at: generatedAt,
  production_ready: false,
  expansion_step: {
    step: 5,
    total_steps: 6,
    status: "complete",
    next_step: "publish_gda_map_layer_after_qa_and_ui_labels"
  },
  outputs: {
    area_crime_signals: "data/processed/gda-cjq06-area-crime-signals.json",
    scoring_readiness: "data/processed/gda-scoring-readiness.json",
    score_prep: "data/processed/gda-score-prep.json",
    score_explanations: "data/processed/gda-score-explanations.json"
  },
  summary: {
    candidate_count: candidates.candidate_areas.length,
    computed_signal_count: areaSignals.filter((area) => area.crime_rate !== null)
      .length,
    score_ready_count: scoreRows.filter((area) => area.score_prep_status === "candidate_score_ready_for_review")
      .length,
    manual_mapping_review_count: readinessRows.filter((area) =>
      area.blockers.some((blocker) =>
        [
          "combined_2025_division_requires_manual_old_cjq06_review",
          "not_computable_missing_old_to_new_garda_mapping"
        ].includes(blocker)
      )
    ).length,
    fallback_blocked_count: readinessRows.filter((area) =>
      area.blockers.includes("pending_fallback_display_boundary")
    ).length
  },
  caveats: [
    "This step prepares GDA CJQ06 signals and score explanations only.",
    "No GDA area is published to `areas.current.json`, `/api/v1/map-layer`, or the public map.",
    "Combined 2025 Garda divisions remain blocked from v1 scoring until manual review."
  ]
};

writeJson(signalsOutputPath, signalsOutput);
writeJson(readinessOutputPath, readinessOutput);
writeJson(scoresOutputPath, scoresOutput);
writeJson(explanationsOutputPath, explanationsOutput);
writeJson(prepOutputPath, prepOutput);

console.log(
  `Prepared GDA CJQ06 signals for ${prepOutput.summary.computed_signal_count} of ${prepOutput.summary.candidate_count} candidates.`
);
console.log(
  `${prepOutput.summary.score_ready_count} candidate scores are review-ready; ${prepOutput.summary.manual_mapping_review_count} need mapping review and ${prepOutput.summary.fallback_blocked_count} need fallback boundaries.`
);

function buildAreaSignal(candidate) {
  const denominator = denominatorByAreaId.get(candidate.id);
  const gardaOverlap = gardaOverlapByAreaId.get(candidate.id);
  const displayArea = displayAreaById.get(candidate.id);
  const primaryName = gardaOverlap?.primary_garda_division_name_2025 ?? null;
  const mapping = primaryName
    ? cjq06MappingByGarda2025Name.get(primaryName)
    : null;
  const divisionSignal = mapping
    ? divisionSignalByCode.get(mapping.cjq06_code)
    : null;
  const hasDisplayBoundary = displayArea?.geometry !== null;
  const hasDenominator =
    typeof denominator?.resident_population === "number" &&
    denominator.resident_population > 0 &&
    denominator.denominator_status?.startsWith(
      "computed_from_saps_small_area_population"
    );
  const hasOverlap =
    typeof gardaOverlap?.primary_overlap_percent_of_display_area === "number" &&
    typeof gardaOverlap?.overlaps?.[0]?.overlap_percent_of_garda_division ===
      "number";
  const sourceOverlapPercent =
    gardaOverlap?.overlaps?.[0]?.overlap_percent_of_garda_division ?? null;
  const canComputeRate =
    hasDisplayBoundary &&
    hasDenominator &&
    hasOverlap &&
    Boolean(divisionSignal) &&
    sourceOverlapPercent > 0;

  const apportionedCrimeCount = canComputeRate
    ? Number(
        (
          divisionSignal.raw_incident_count *
          (sourceOverlapPercent / 100)
        ).toFixed(2)
      )
    : null;
  const crimeRate = canComputeRate
    ? Number(
        ((apportionedCrimeCount / denominator.resident_population) * 1000).toFixed(2)
      )
    : null;

  return {
    area_id: candidate.id,
    area_name: denominator?.area_name ?? candidate.name,
    county_or_local_authority: candidate.county_or_local_authority,
    display_geography: displayArea?.properties?.type ?? candidate.suggested_display_unit,
    source_table_id: "CJQ06",
    source_period: divisionSignals.source_period,
    source_geography_2025: primaryName,
    source_geography_cjq06: divisionSignal?.garda_division_name ?? mapping?.cjq06_name ?? null,
    cjq06_division_code: divisionSignal?.garda_division_code ?? mapping?.cjq06_code ?? null,
    old_new_mapping_status:
      mapping?.mapping_status ?? "missing_old_to_new_garda_mapping",
    old_new_mapping_match_quality: mapping?.match_quality ?? null,
    old_new_mapping_review_required: mapping?.review_required === true,
    old_new_mapping_note: mapping?.note ?? "No candidate CJQ06 mapping found.",
    display_overlap_percent: gardaOverlap?.primary_overlap_percent_of_display_area ?? null,
    source_overlap_percent: sourceOverlapPercent,
    denominator_population: denominator?.resident_population ?? null,
    raw_source_incident_count: divisionSignal?.raw_incident_count ?? null,
    apportioned_crime_count: apportionedCrimeCount,
    top_offence_groups: divisionSignal
      ? buildTopOffenceGroups({
          divisionSignal,
          sourceOverlapPercent,
          denominatorPopulation: denominator?.resident_population ?? null,
          canComputeRate
        })
      : [],
    official_alert_detail: divisionSignal
      ? buildOfficialAlertDetail({
          candidate,
          divisionSignal,
          mapping,
          gardaOverlap,
          denominator,
          topOffenceGroups: buildTopOffenceGroups({
            divisionSignal,
            sourceOverlapPercent,
            denominatorPopulation: denominator?.resident_population ?? null,
            canComputeRate
          }),
          crimeRate,
          apportionedCrimeCount
        })
      : null,
    crime_rate: crimeRate,
    relative_incident_index: divisionSignal?.relative_incident_index ?? null,
    crime_rate_signal: divisionSignal?.crime_rate_signal ?? null,
    confidence: divisionSignal ? (mapping?.safe_for_candidate_rate ? 0.5 : 0.42) : 0,
    rate_status: getRateStatus({
      hasDisplayBoundary,
      hasDenominator,
      hasOverlap,
      mapping,
      divisionSignal,
      sourceOverlapPercent,
      canComputeRate
    }),
    status: divisionSignal
      ? "computed_from_cjq06_gda_estimate_not_production_ready"
      : "blocked_missing_cjq06_division_signal",
    production_ready: false
  };
}

function buildReadinessRow(signal) {
  const blockers = [];

  if (signal.rate_status !== "computed_candidate_per_1000_residents_not_production") {
    addBlocker(blockers, signal.rate_status);
  }

  if (signal.old_new_mapping_review_required) {
    addBlocker(blockers, "combined_2025_division_requires_manual_old_cjq06_review");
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

  if (
    typeof signal.denominator_population !== "number" ||
    signal.denominator_population < policy.min_denominator_population
  ) {
    addBlocker(blockers, "population_denominator_below_or_missing");
  }

  if (
    typeof signal.display_overlap_percent !== "number" ||
    signal.display_overlap_percent < policy.min_display_overlap_percent
  ) {
    addBlocker(blockers, "display_overlap_below_or_missing");
  }

  if (
    typeof signal.source_overlap_percent !== "number" ||
    signal.source_overlap_percent < policy.min_source_overlap_percent
  ) {
    addBlocker(blockers, "source_overlap_below_or_missing");
  }

  const scoreReady = blockers.length === 0;

  return {
    area_id: signal.area_id,
    area_name: signal.area_name,
    status: scoreReady ? "candidate_score_ready_for_review" : "blocked",
    eligible_for_score_prep: scoreReady,
    eligible_for_v1_review: scoreReady,
    production_ready: false,
    blockers,
    blocker_labels: blockers.map(getBlockerLabel),
    source_table_id: signal.source_table_id,
    source_period: signal.source_period,
    source_geography_2025: signal.source_geography_2025,
    source_geography_cjq06: signal.source_geography_cjq06,
    old_new_mapping_status: signal.old_new_mapping_status,
    old_new_mapping_review_required: signal.old_new_mapping_review_required,
    denominator_population: signal.denominator_population,
    candidate_crime_rate_per_1000_residents: signal.crime_rate,
    candidate_crime_rate_signal: signal.crime_rate_signal,
    display_overlap_percent: signal.display_overlap_percent,
    source_overlap_percent: signal.source_overlap_percent,
    note: scoreReady
      ? "GDA candidate has enough prep data for human score review; it is still not published."
      : "GDA candidate remains blocked from score prep until listed issues are resolved."
  };
}

function buildScoreRow(readiness) {
  const candidateScore = readiness.eligible_for_score_prep
    ? Math.round(readiness.candidate_crime_rate_signal)
    : null;

  return {
    area_id: readiness.area_id,
    area_name: readiness.area_name,
    score_prep_status: readiness.eligible_for_score_prep
      ? "candidate_score_ready_for_review"
      : "blocked",
    candidate_score: candidateScore,
    color_band: candidateScore === null ? null : getColorBand(candidateScore),
    production_ready: false,
    publication_status: "not_map_published",
    blockers: readiness.blockers,
    blocker_labels: readiness.blocker_labels,
    score_inputs: {
      candidate_crime_rate_signal: readiness.candidate_crime_rate_signal,
      candidate_crime_rate_per_1000_residents:
        readiness.candidate_crime_rate_per_1000_residents,
      denominator_population: readiness.denominator_population,
      display_overlap_percent: readiness.display_overlap_percent,
      source_overlap_percent: readiness.source_overlap_percent
    }
  };
}

function buildExplanationRow(scoreRow) {
  const signal = areaSignals.find((area) => area.area_id === scoreRow.area_id);
  const readiness = readinessRows.find((area) => area.area_id === scoreRow.area_id);

  return {
    area_id: scoreRow.area_id,
    area_name: scoreRow.area_name,
    production_ready: false,
    publication_status: "not_map_published",
    candidate_score: scoreRow.candidate_score,
    color_band: scoreRow.color_band,
    score_prep_status: scoreRow.score_prep_status,
    used_cjq06_candidate_signal: scoreRow.candidate_score !== null,
    source_summary: {
      source_table_id: "CJQ06",
      source_period: signal?.source_period ?? [],
      source_geography_2025: signal?.source_geography_2025 ?? null,
      source_geography_cjq06: signal?.source_geography_cjq06 ?? null,
      denominator_population: signal?.denominator_population ?? null
    },
    blocked_data: readiness.blockers.map((blocker) => ({
      code: blocker,
      label: getBlockerLabel(blocker),
      production_ready: false
    })),
    summary_label:
      scoreRow.candidate_score !== null
        ? `GDA 候选分 ${scoreRow.candidate_score}，来自 CJQ06 聚合信号和 GDA overlap；仍未发布到地图。`
        : `GDA 候选分暂不可用：${readiness.blocker_labels[0] ?? "等待数据审查"}。`
  };
}

function getRateStatus({
  hasDisplayBoundary,
  hasDenominator,
  hasOverlap,
  mapping,
  divisionSignal,
  sourceOverlapPercent,
  canComputeRate
}) {
  if (!hasDisplayBoundary) {
    return "pending_fallback_display_boundary";
  }
  if (!hasDenominator) {
    return "not_computable_pending_denominator";
  }
  if (!hasOverlap) {
    return "not_computable_pending_garda_overlap";
  }
  if (!mapping) {
    return "not_computable_missing_old_to_new_garda_mapping";
  }
  if (!divisionSignal) {
    return "not_computable_missing_cjq06_division_signal";
  }
  if (sourceOverlapPercent <= 0) {
    return "not_computable_source_overlap_below_threshold";
  }
  if (!mapping.safe_for_candidate_rate) {
    return "computed_candidate_requires_manual_mapping_review_not_production";
  }
  return canComputeRate
    ? "computed_candidate_per_1000_residents_not_production"
    : "not_computable_pending_review";
}

function buildTopOffenceGroups({
  divisionSignal,
  sourceOverlapPercent,
  denominatorPopulation,
  canComputeRate
}) {
  return divisionSignal.offence_counts
    .filter((offence) => offence.incident_count > 0)
    .sort((a, b) => b.incident_count - a.incident_count)
    .slice(0, 4)
    .map((offence, index) => {
      const apportionedIncidentCount =
        canComputeRate && typeof sourceOverlapPercent === "number"
          ? Number((offence.incident_count * (sourceOverlapPercent / 100)).toFixed(2))
          : null;
      const apportionedRate =
        apportionedIncidentCount !== null &&
        typeof denominatorPopulation === "number" &&
        denominatorPopulation > 0
          ? Number(((apportionedIncidentCount / denominatorPopulation) * 1000).toFixed(2))
          : null;

      return {
        rank: index + 1,
        offence_code: offence.offence_code,
        offence_label: offence.offence_label,
        source_incident_count: offence.incident_count,
        apportioned_incident_count: apportionedIncidentCount,
        apportioned_rate_per_1000_residents: apportionedRate,
        record_note:
          "Official CJQ06 Garda Division aggregate; not a street-level incident record."
      };
    });
}

function buildOfficialAlertDetail({
  candidate,
  divisionSignal,
  mapping,
  gardaOverlap,
  denominator,
  topOffenceGroups,
  crimeRate,
  apportionedCrimeCount
}) {
  const triggerReasons = [];

  if (typeof crimeRate === "number" && crimeRate >= 50) {
    triggerReasons.push({
      code: "candidate_rate_high",
      label: `候选每千人犯罪率 ${crimeRate}`,
      value: crimeRate,
      threshold: 50
    });
  }

  if (divisionSignal.relative_incident_index >= 90) {
    triggerReasons.push({
      code: "division_relative_index_high",
      label: `Garda Division 相对事件指数 ${divisionSignal.relative_incident_index}`,
      value: divisionSignal.relative_incident_index,
      threshold: 90
    });
  }

  return {
    status: triggerReasons.length > 0 ? "active" : "inactive",
    production_ready: false,
    source_table_label: "Recorded crime incidents by Garda Division, type of offence and quarter",
    source_table_id: "CJQ06",
    source_period: divisionSignals.source_period,
    source_period_label: formatPeriod(divisionSignals.source_period),
    source_geography: divisionSignal.garda_division_name,
    source_geography_2025: gardaOverlap?.primary_garda_division_name_2025 ?? null,
    source_geography_cjq06: divisionSignal.garda_division_name,
    display_area_id: candidate.id,
    display_area_name: candidate.name,
    geography_match_quality: mapping?.match_quality ?? "missing_old_to_new_mapping",
    old_new_mapping_status: mapping?.mapping_status ?? "missing",
    trigger_reasons: triggerReasons,
    metrics: {
      division_raw_incident_count: divisionSignal.raw_incident_count,
      division_weighted_incident_count: divisionSignal.weighted_incident_count,
      division_relative_incident_index: divisionSignal.relative_incident_index,
      display_overlap_percent:
        gardaOverlap?.primary_overlap_percent_of_display_area ?? null,
      source_overlap_percent:
        gardaOverlap?.overlaps?.[0]?.overlap_percent_of_garda_division ?? null,
      denominator_population: denominator?.resident_population ?? null,
      apportioned_incident_count: apportionedCrimeCount,
      candidate_rate_per_1000_residents: crimeRate,
      candidate_rate_available: typeof crimeRate === "number"
    },
    records: topOffenceGroups,
    interpretation:
      triggerReasons.length > 0
        ? "该 GDA 区域对应的官方 Garda Division 聚合记录达到当前警报阈值，建议查看 offence group 构成。"
        : "该 GDA 区域当前未达到警报阈值。",
    caveats: [
      "GDA alert detail is a prep-only aggregate record.",
      "Combined 2025 Garda divisions require manual old/new CJQ06 mapping review before publication.",
      "Not a street-level or real-time incident record."
    ]
  };
}

function formatPeriod(periods) {
  if (periods.length === 0) {
    return "Unknown";
  }

  if (periods.length === 1) {
    return periods[0];
  }

  return `${periods[0]}-${periods[periods.length - 1]}`;
}

function summarizeSignals(areas) {
  return {
    total_area_count: areas.length,
    computed_signal_count: areas.filter((area) => area.crime_rate !== null).length,
    mapped_cjq06_signal_count: areas.filter((area) => area.cjq06_division_code !== null)
      .length,
    fallback_blocked_count: areas.filter(
      (area) => area.rate_status === "pending_fallback_display_boundary"
    ).length,
    manual_mapping_review_count: areas.filter(
      (area) => area.old_new_mapping_review_required
    ).length
  };
}

function summarizeReadiness(areas) {
  return {
    total_area_count: areas.length,
    score_prep_ready_count: areas.filter((area) => area.eligible_for_score_prep)
      .length,
    v1_review_ready_count: areas.filter((area) => area.eligible_for_v1_review)
      .length,
    blocked_area_count: areas.filter((area) => !area.eligible_for_score_prep)
      .length
  };
}

function summarizeScores(areas) {
  return {
    total_area_count: areas.length,
    candidate_score_ready_count: areas.filter(
      (area) => area.score_prep_status === "candidate_score_ready_for_review"
    ).length,
    blocked_area_count: areas.filter((area) => area.score_prep_status === "blocked")
      .length
  };
}

function summarizeExplanations(areas) {
  return {
    total_area_count: areas.length,
    candidate_score_explained_count: areas.filter(
      (area) => area.used_cjq06_candidate_signal
    ).length,
    blocked_explanation_count: areas.filter((area) => area.blocked_data.length > 0)
      .length
  };
}

function getColorBand(score) {
  if (score >= 80) {
    return "green";
  }
  if (score >= 60) {
    return "yellow";
  }
  if (score >= 40) {
    return "orange";
  }
  return "red";
}

function getBlockerLabel(blocker) {
  switch (blocker) {
    case "pending_fallback_display_boundary":
      return "等待 fallback 展示边界";
    case "computed_candidate_requires_manual_mapping_review_not_production":
    case "combined_2025_division_requires_manual_old_cjq06_review":
      return "2025 合并 Garda 分区需要人工映射复核";
    case "missing_candidate_crime_rate":
      return "缺少候选每千人犯罪率";
    case "missing_candidate_crime_rate_signal":
      return "缺少候选犯罪率信号";
    case "candidate_signal_confidence_below_threshold":
      return "候选信号置信度低于阈值";
    case "population_denominator_below_or_missing":
      return "人口基数缺失或低于阈值";
    case "display_overlap_below_or_missing":
      return "显示区域覆盖比例缺失或低于阈值";
    case "source_overlap_below_or_missing":
    case "not_computable_source_overlap_below_threshold":
      return "来源 Garda 分区覆盖比例缺失或低于阈值";
    case "not_computable_pending_denominator":
      return "人口 denominator 尚未准备好";
    case "not_computable_pending_garda_overlap":
      return "Garda overlap 尚未准备好";
    case "not_computable_missing_old_to_new_garda_mapping":
      return "缺少旧/新 Garda 分区映射";
    case "not_computable_missing_cjq06_division_signal":
      return "缺少 CJQ06 分区信号";
    default:
      return "GDA 候选评分暂未通过准入";
  }
}

function addBlocker(blockers, blocker) {
  if (blocker && !blockers.includes(blocker)) {
    blockers.push(blocker);
  }
}

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
