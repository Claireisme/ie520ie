import fs from "node:fs";

const cjq06Endpoint =
  "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJQ06/JSON-stat/2.0/en";
const rawPath = new URL("../data/raw/cso/cjq06.json", import.meta.url);
const areaMapPath = new URL(
  "../data/seed/garda-division-area-map.v1.json",
  import.meta.url
);
const denominatorsPath = new URL(
  "../data/processed/area-denominators.json",
  import.meta.url
);
const crosswalkPath = new URL(
  "../data/processed/geography-crosswalk.json",
  import.meta.url
);
const divisionOutputPath = new URL(
  "../data/processed/cjq06-division-crime-signals.json",
  import.meta.url
);
const areaOutputPath = new URL(
  "../data/processed/area-crime-signals.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");

if (shouldRefresh || !fs.existsSync(rawPath)) {
  fs.mkdirSync(new URL("../data/raw/cso/", import.meta.url), { recursive: true });
  const response = await fetch(cjq06Endpoint);
  if (!response.ok) {
    throw new Error(`Unable to fetch CJQ06: HTTP ${response.status}`);
  }
  const text = await response.text();
  fs.writeFileSync(rawPath, `${text.trim()}\n`);
}

const root = JSON.parse(fs.readFileSync(rawPath, "utf8"));
const dataset = root.dataset ?? root;
const areaMap = JSON.parse(fs.readFileSync(areaMapPath, "utf8"));
const denominators = fs.existsSync(denominatorsPath)
  ? JSON.parse(fs.readFileSync(denominatorsPath, "utf8"))
  : { areas: [] };
const crosswalk = fs.existsSync(crosswalkPath)
  ? JSON.parse(fs.readFileSync(crosswalkPath, "utf8"))
  : { rows: [] };
const denominatorByAreaId = new Map(
  denominators.areas.map((area) => [area.area_id, area])
);
const crosswalkByAreaId = new Map(
  crosswalk.rows.map((row) => [row.area_id, row])
);

const dimensionIds = dataset.id ?? dataset.dimension.id;
const sizes = dataset.size ?? dataset.dimension.size;
const quarterDimId = "TLIST(Q1)";
const divisionDimId = "C02481V03160";
const offenceDimId = "C02480V03003";

const quarters = getOrderedCategories(dataset.dimension[quarterDimId]);
const divisions = getOrderedCategories(dataset.dimension[divisionDimId]);
const offences = getOrderedCategories(dataset.dimension[offenceDimId]);
const latestQuarters = quarters.slice(-4);
const selectedOffenceGroups = getSelectedOffenceGroups(offences);

const divisionSignals = divisions.map((division) => {
  const offenceCounts = selectedOffenceGroups.map((offence) => ({
    offence_code: offence.code,
    offence_label: offence.label,
    weight: offence.weight,
    incident_count: sumValues({
      quarters: latestQuarters,
      division,
      offence
    })
  }));
  const rawIncidentCount = offenceCounts.reduce(
    (total, offence) => total + offence.incident_count,
    0
  );
  const weightedIncidentCount = Number(
    offenceCounts
      .reduce((total, offence) => total + offence.incident_count * offence.weight, 0)
      .toFixed(2)
  );

  return {
    garda_division_code: division.code,
    garda_division_name: division.label,
    source_table_id: "CJQ06",
    source_period: latestQuarters.map((quarter) => quarter.label),
    selected_offence_group_count: selectedOffenceGroups.length,
    raw_incident_count: rawIncidentCount,
    weighted_incident_count: weightedIncidentCount,
    offence_counts: offenceCounts
  };
});

const weightedCounts = divisionSignals.map((signal) => signal.weighted_incident_count);
const minWeightedCount = Math.min(...weightedCounts);
const maxWeightedCount = Math.max(...weightedCounts);

for (const signal of divisionSignals) {
  signal.relative_incident_index = normalizeIncidentIndex(
    signal.weighted_incident_count,
    minWeightedCount,
    maxWeightedCount
  );
  signal.crime_rate_signal = 100 - signal.relative_incident_index;
  signal.confidence = 0.56;
  signal.status = "computed_from_cjq06_latest_4_quarters_not_population_adjusted";
}

const divisionByCode = new Map(
  divisionSignals.map((signal) => [signal.garda_division_code, signal])
);

const areaSignals = {
  version: "area_crime_signals_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  import_source: "data/raw/cso/cjq06.json",
  signal_status: "cjq06_division_signal_computed_pending_boundary_review",
  notes: [
    "CJQ06 has been processed for the latest 4 completed quarters.",
    "Signals are relative incident indexes, not population-adjusted crime rates.",
    "Area values use manual Garda Division to postal-district estimates and are not production-ready.",
    "Rates remain null until reviewed denominators and boundary overlap weights are available."
  ],
  areas: areaMap.areas.map((area) => {
    const divisionSignal = divisionByCode.get(area.garda_division_code);
    const denominator = denominatorByAreaId.get(area.area_id);
    const crosswalkRow = crosswalkByAreaId.get(area.area_id);
    const hasDenominator =
      typeof denominator?.resident_population === "number" &&
      denominator.resident_population > 0;
    const hasReviewedGeographyOverlap =
      typeof crosswalkRow?.source_overlap_percent === "number" &&
      crosswalkRow.source_overlap_percent > 0 &&
      crosswalkRow.safe_for_candidate_rate === true;
    const canComputeRate =
      hasDenominator && hasReviewedGeographyOverlap;

    if (!divisionSignal) {
      return {
        area_id: area.area_id,
        area_name: area.area_name,
        display_geography: areaMap.display_geography,
        source_table_id: "CJQ06",
        source_period: latestQuarters.map((quarter) => quarter.label),
        source_geography: area.garda_division_name,
        geography_match_quality: "division_not_found",
        overlap_percent: crosswalkRow?.overlap_percent ?? null,
        denominator_population: denominator?.resident_population ?? null,
        crime_count: null,
        top_offence_groups: [],
        crime_rate: null,
        crime_rate_signal: null,
        confidence: 0,
        rate_status: "not_computable_missing_division_signal",
        status: "failed_missing_division_signal"
      };
    }

    const apportionedCrimeCount = canComputeRate
      ? Number(
          (
            divisionSignal.raw_incident_count *
            (crosswalkRow.source_overlap_percent / 100)
          ).toFixed(2)
        )
      : null;
    const crimeRate = canComputeRate
      ? Number(
          ((apportionedCrimeCount / denominator.resident_population) * 1000).toFixed(2)
        )
      : null;
    const topOffenceGroups = getTopOffenceGroups({
      offenceCounts: divisionSignal.offence_counts,
      rawIncidentCount: divisionSignal.raw_incident_count,
      sourceOverlapPercent: crosswalkRow?.source_overlap_percent ?? null,
      denominatorPopulation: denominator?.resident_population ?? null,
      canComputeRate
    });
    const officialAlertDetail = buildOfficialAlertDetail({
      area,
      signal: divisionSignal,
      sourcePeriod: latestQuarters.map((quarter) => quarter.label),
      crosswalkRow,
      denominator,
      canComputeRate,
      topOffenceGroups,
      crimeRate,
      apportionedCrimeCount
    });

    return {
      area_id: area.area_id,
      area_name: area.area_name,
      display_geography: areaMap.display_geography,
      source_table_id: "CJQ06",
      source_period: latestQuarters.map((quarter) => quarter.label),
      source_geography: divisionSignal.garda_division_name,
      geography_match_quality: area.match_quality,
      overlap_percent: crosswalkRow?.overlap_percent ?? null,
      source_overlap_percent: crosswalkRow?.source_overlap_percent ?? null,
      denominator_population: denominator?.resident_population ?? null,
      crime_count: divisionSignal.raw_incident_count,
      apportioned_crime_count: apportionedCrimeCount,
      top_offence_groups: topOffenceGroups,
      official_alert_detail: officialAlertDetail,
      crime_rate: crimeRate,
      relative_incident_index: divisionSignal.relative_incident_index,
      crime_rate_signal: divisionSignal.crime_rate_signal,
      confidence: area.confidence,
      rate_status: canComputeRate
        ? "computed_candidate_per_1000_residents_not_production"
        : hasDenominator
          ? crosswalkRow?.code_mapping_review_status ??
            "not_computable_pending_garda_boundary_overlap"
          : "not_computable_pending_denominator_and_overlap",
      status: "computed_from_cjq06_division_estimate_not_production_ready"
    };
  })
};

const divisionOutput = {
  version: "cjq06_division_crime_signals_v1",
  generated_at: areaSignals.generated_at,
  production_ready: false,
  source_table_id: "CJQ06",
  source_endpoint: cjq06Endpoint,
  source_label: dataset.label,
  source_updated: dataset.updated,
  source_period: latestQuarters.map((quarter) => quarter.label),
  selected_offence_groups: selectedOffenceGroups.map((offence) => ({
    code: offence.code,
    label: offence.label,
    weight: offence.weight
  })),
  caveats: [
    "Counts are not population-adjusted.",
    "Fraud, road/traffic, justice procedure, and miscellaneous groups are excluded from the broad public-safety signal.",
    "Use division signals only after geography mapping and confidence caveats are shown."
  ],
  divisions: divisionSignals
};

fs.writeFileSync(divisionOutputPath, `${JSON.stringify(divisionOutput, null, 2)}\n`);
fs.writeFileSync(areaOutputPath, `${JSON.stringify(areaSignals, null, 2)}\n`);

console.log(
  `Processed CJQ06 ${latestQuarters.map((quarter) => quarter.label).join(", ")} for ${divisionSignals.length} Garda divisions.`
);
console.log(`Wrote ${areaSignals.areas.length} area crime signal estimates.`);

function getOrderedCategories(dimension) {
  const labels = dimension.category.label ?? {};
  const indexes = dimension.category.index ?? {};

  if (Array.isArray(indexes)) {
    return indexes.map((code, index) => ({
      code,
      index,
      label: labels[code] ?? code
    }));
  }

  return Object.entries(indexes)
    .map(([code, index]) => ({
      code,
      index,
      label: labels[code] ?? code
    }))
    .sort((a, b) => a.index - b.index);
}

function getSelectedOffenceGroups(offences) {
  const weights = new Map([
    ["01", 1],
    ["02", 1],
    ["03", 0.9],
    ["04", 0.5],
    ["05", 0.7],
    ["06", 0.8],
    ["07", 0.6],
    ["08", 0.45],
    ["10", 0.4],
    ["11", 0.6],
    ["12", 0.35],
    ["13", 0.4]
  ]);

  return offences
    .filter((offence) => weights.has(offence.code))
    .map((offence) => ({
      ...offence,
      weight: weights.get(offence.code)
    }));
}

function getTopOffenceGroups({
  offenceCounts,
  rawIncidentCount,
  sourceOverlapPercent,
  denominatorPopulation,
  canComputeRate
}) {
  return offenceCounts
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
        offence_weight: offence.weight,
      source_incident_count: offence.incident_count,
        source_share_percent: Number(
          ((offence.incident_count / rawIncidentCount) * 100).toFixed(2)
        ),
        apportioned_incident_count: apportionedIncidentCount,
        apportioned_rate_per_1000_residents: apportionedRate,
      record_note:
        "Official CJQ06 Garda Division aggregate; not a street-level incident record."
      };
    });
}

function buildOfficialAlertDetail({
  area,
  signal,
  sourcePeriod,
  crosswalkRow,
  denominator,
  canComputeRate,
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

  if (typeof signal.relative_incident_index === "number" && signal.relative_incident_index >= 90) {
    triggerReasons.push({
      code: "division_relative_index_high",
      label: `Garda Division 相对事件指数 ${signal.relative_incident_index}`,
      value: signal.relative_incident_index,
      threshold: 90
    });
  }

  return {
    status: triggerReasons.length > 0 ? "active" : "inactive",
    production_ready: false,
    source_table_id: "CJQ06",
    source_table_label: "Recorded crime incidents by Garda Division, type of offence and quarter",
    source_period: sourcePeriod,
    source_period_label: formatPeriod(sourcePeriod),
    source_geography: signal.garda_division_name,
    display_area_id: area.area_id,
    display_area_name: area.area_name,
    geography_match_quality: area.match_quality,
    trigger_reasons: triggerReasons,
    metrics: {
      division_raw_incident_count: signal.raw_incident_count,
      division_weighted_incident_count: signal.weighted_incident_count,
      division_relative_incident_index: signal.relative_incident_index,
      display_overlap_percent: crosswalkRow?.overlap_percent ?? null,
      source_overlap_percent: crosswalkRow?.source_overlap_percent ?? null,
      denominator_population: denominator?.resident_population ?? null,
      apportioned_incident_count: apportionedCrimeCount,
      candidate_rate_per_1000_residents: crimeRate,
      candidate_rate_available: canComputeRate
    },
    records: topOffenceGroups,
    interpretation:
      triggerReasons.length > 0
        ? "该区域对应的官方 Garda Division 聚合记录达到当前警报阈值，建议查看 offence group 构成。"
        : "该区域当前未达到警报阈值。",
    caveats: [
      "CJQ06 是官方 CSO/PxStat Garda Division 聚合统计，不是街道、楼宇或实时事件数据。",
      "区域数值通过当前显示边界与 Garda Division/Small Area overlap 估算，仍为非生产级候选信号。",
      "警报只解释官方聚合信号，不替代报警、官方安全建议或个人判断。"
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

function sumValues({ quarters, division, offence }) {
  return quarters.reduce(
    (total, quarter) =>
      total +
      getValue({
        "TLIST(Q1)": quarter.index,
        C02481V03160: division.index,
        C02480V03003: offence.index
      }),
    0
  );
}

function getValue(indexByDimension) {
  let flatIndex = 0;
  let multiplier = 1;

  for (let i = dimensionIds.length - 1; i >= 0; i -= 1) {
    const dimensionId = dimensionIds[i];
    const index = dimensionId === "STATISTIC" ? 0 : indexByDimension[dimensionId];
    flatIndex += index * multiplier;
    multiplier *= sizes[i];
  }

  return Number(dataset.value[flatIndex] ?? 0);
}

function normalizeIncidentIndex(value, min, max) {
  if (max === min) {
    return 50;
  }
  return Math.round(((value - min) / (max - min)) * 100);
}
