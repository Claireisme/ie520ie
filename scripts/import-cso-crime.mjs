import fs from "node:fs";

const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const registryPath = new URL(
  "../data/seed/baseline-v1-source-registry.json",
  import.meta.url
);
const rawOutputPath = new URL(
  "../data/raw/cso/recorded-crime-table-candidates.json",
  import.meta.url
);
const processedOutputPath = new URL(
  "../data/processed/area-crime-signals.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");

const candidateTables = [
  {
    table_id: "CJA07",
    title: "Recorded crime incidents by Garda Station, Type of Offence, and Year",
    reason:
      "Listed by CSO Recorded Crime release data pages; Garda Station is the finest candidate geography found so far.",
    endpoint:
      "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJA07/JSON-stat/2.0/en",
    status: "candidate_for_fine_geography_review",
    caveats: [
      "Annual rather than quarterly.",
      "Requires station-to-area mapping and population/rate handling before scoring."
    ]
  },
  {
    table_id: "CJQ01",
    title: "Recorded Crime offences",
    reason:
      "Referenced from CSO Recorded Crime releases as a PxStat table for detailed recorded crime offences.",
    endpoint:
      "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJQ01/JSON-stat/1.0/en",
    status: "candidate_needs_dimension_review",
    caveats: [
      "Some public catalogue entries refer to older 'Under Reservation' wording.",
      "Confirm latest live table metadata and geography dimensions before using in scores."
    ]
  },
  {
    table_id: "CJQ05",
    title: "Recorded crime incidents by Garda Region, Type of Offence, and Quarter",
    reason:
      "Listed by CSO Recorded Crime release data pages; useful as a regional parent-geography candidate.",
    endpoint:
      "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJQ05/JSON-stat/2.0/en",
    status: "candidate_for_parent_geography_review",
    caveats: [
      "Garda Region is too coarse for precise Dublin postal-district scoring.",
      "May be useful as low-confidence parent context."
    ]
  },
  {
    table_id: "CJQ06",
    title: "Recorded crime incidents by Garda Division, Type of Offence, and Quarter",
    reason:
      "Listed by CSO Recorded Crime release data pages and data.gov.ie; best current candidate for the first CSO crime_rate_signal.",
    endpoint:
      "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJQ06/JSON-stat/2.0/en",
    status: "candidate_for_area_signal_review",
    caveats: [
      "Garda Division still does not equal postal district.",
      "Requires Garda Division to display-area join and confidence caveats."
    ]
  },
  {
    table_id: "CJQ07",
    title: "Recorded Crime regional or related breakdown",
    reason:
      "Referenced beside CJQ01 in CSO Recorded Crime releases; likely relevant for geography or regional analysis.",
    endpoint:
      "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJQ07/JSON-stat/1.0/en",
    status: "candidate_needs_dimension_review",
    caveats: [
      "Exact title and dimensions must be confirmed through PxStat metadata.",
      "Only use if the geography dimension can support the baseline v1 join policy."
    ]
  },
  {
    table_id: "CJQ08",
    title:
      "Recorded crime incidents of Fraud, Deception & Related offences directly reported to the Gardaí by Garda Division and Quarter",
    reason:
      "Listed by CSO Recorded Crime release data pages; useful for fraud-specific caveats with Garda Division geography.",
    endpoint:
      "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/CJQ08/JSON-stat/2.0/en",
    status: "candidate_for_fraud_context_review",
    caveats: [
      "Fraud-specific table, not a broad safety/crime signal.",
      "Use as caveat/context only unless the product explicitly exposes a fraud-only layer."
    ]
  }
];

const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));
const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));

fs.mkdirSync(new URL("../data/raw/cso/", import.meta.url), { recursive: true });

let rawImport;

if (!shouldRefresh && fs.existsSync(rawOutputPath)) {
  rawImport = JSON.parse(fs.readFileSync(rawOutputPath, "utf8"));
} else {
  rawImport = {
    version: "cso_recorded_crime_import_v1",
    generated_at: new Date().toISOString(),
    refresh_attempted: shouldRefresh,
    source_registry: "data/seed/baseline-v1-source-registry.json",
    source_id: "cso_recorded_crime_pxstat",
    official_source_url:
      registry.sources.find((source) => source.id === "cso_recorded_crime_pxstat")
        ?.url ?? "https://www.cso.ie/en/statistics/crimeandjustice/recordedcrime/",
    pxstat_notes: [
      "Use CSO/PxStat machine-readable data instead of scraping release pages.",
      "Review table dimensions before deriving area scores.",
      "The app displays postal districts; official crime data may use Garda administrative geography."
    ],
    candidate_tables: []
  };

  for (const candidate of candidateTables) {
    const table = {
      ...candidate,
      import_status: shouldRefresh ? "pending_fetch" : "not_fetched_offline_mode",
      metadata_summary: null,
      fetch_error: null
    };

    if (shouldRefresh) {
      try {
        const response = await fetch(candidate.endpoint);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const dataset = await response.json();
        table.import_status = "fetched";
        table.metadata_summary = summarizeJsonStat(dataset);
        table.review_decision = reviewCandidateTable(
          candidate.table_id,
          table.metadata_summary
        );
      } catch (error) {
        table.import_status = "fetch_failed";
        table.fetch_error = error instanceof Error ? error.message : String(error);
      }
    }

    rawImport.candidate_tables.push(table);
  }

  fs.writeFileSync(rawOutputPath, `${JSON.stringify(rawImport, null, 2)}\n`);
}

for (const candidate of candidateTables) {
  if (
    !rawImport.candidate_tables.some(
      (table) => table.table_id === candidate.table_id
    )
  ) {
    const table = {
      ...candidate,
      import_status: shouldRefresh ? "pending_fetch" : "not_fetched_offline_mode",
      metadata_summary: null,
      fetch_error: null
    };

    if (shouldRefresh) {
      try {
        const response = await fetch(candidate.endpoint);
        if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const dataset = await response.json();
      table.import_status = "fetched";
      table.metadata_summary = summarizeJsonStat(dataset);
      table.review_decision = reviewCandidateTable(
        candidate.table_id,
        table.metadata_summary
      );
    } catch (error) {
      table.import_status = "fetch_failed";
        table.fetch_error = error instanceof Error ? error.message : String(error);
      }
    }

    rawImport.candidate_tables.push(table);
    fs.writeFileSync(rawOutputPath, `${JSON.stringify(rawImport, null, 2)}\n`);
  }
}

const processed = {
  version: "area_crime_signals_v1",
  generated_at: rawImport.generated_at,
  production_ready: false,
  import_source: "data/raw/cso/recorded-crime-table-candidates.json",
  signal_status: getProcessedSignalStatus(rawImport.candidate_tables, shouldRefresh),
  notes: [
    "No official crime counts have been joined to app areas yet.",
    "This file establishes the area-level contract for future CSO crime signals.",
    "Values remain null until a reviewed CSO table and geography join are selected."
  ],
  areas: areas.features.map((feature) => ({
    area_id: feature.properties.id,
    area_name: feature.properties.name,
    display_geography: feature.properties.type,
    source_table_id: null,
    source_period: null,
    source_geography: null,
    geography_match_quality: "not_joined",
    crime_count: null,
    crime_rate: null,
    crime_rate_signal: null,
    confidence: 0,
    status: "pending_cso_table_and_geography_join"
  }))
};

fs.writeFileSync(processedOutputPath, `${JSON.stringify(processed, null, 2)}\n`);

console.log(
  `Registered ${rawImport.candidate_tables.length} CSO Recorded Crime candidate tables.`
);
console.log(`Wrote ${processed.areas.length} pending area crime signal rows.`);

function summarizeJsonStat(dataset) {
  const unwrapped = dataset.dataset ?? dataset;
  const dimensionIds =
    unwrapped.id ??
    unwrapped.dimension?.id ??
    Object.keys(unwrapped.dimension ?? {}).filter(
      (key) => !["id", "size", "role"].includes(key)
    );
  const dimensionSizes = unwrapped.size ?? unwrapped.dimension?.size ?? [];

  return {
    label: unwrapped.label ?? null,
    source: unwrapped.source ?? null,
    updated: unwrapped.updated ?? null,
    class: unwrapped.class ?? null,
    version: unwrapped.version ?? null,
    dimensions: Array.isArray(dimensionIds)
      ? dimensionIds.map((dimensionId, index) => ({
          id: dimensionId,
          size: Array.isArray(dimensionSizes) ? dimensionSizes[index] : null,
          label: unwrapped.dimension?.[dimensionId]?.label ?? null,
          categories: countCategories(unwrapped.dimension?.[dimensionId]),
          sample_categories: sampleCategories(unwrapped.dimension?.[dimensionId])
        }))
      : []
  };
}

function countCategories(dimension) {
  const index = dimension?.category?.index;
  if (!index) {
    return 0;
  }
  return Array.isArray(index) ? index.length : Object.keys(index).length;
}

function sampleCategories(dimension) {
  const labels = dimension?.category?.label ?? {};
  return Object.entries(labels)
    .slice(0, 8)
    .map(([code, label]) => ({ code, label }));
}

function reviewCandidateTable(tableId, metadataSummary) {
  const dimensions = metadataSummary.dimensions;
  const labels = dimensions.map((dimension) => dimension.label ?? dimension.id);
  const hasAreaOrRegion = labels.some((label) =>
    /garda|region|division|district|county|area/i.test(label)
  );
  const hasQuarter = labels.some((label) => /quarter|time|period/i.test(label));
  const hasOffence = labels.some((label) => /offence|crime/i.test(label));

  if (tableId === "CJQ01") {
    return {
      status: "not_sufficient_for_area_signal",
      reason:
        "Live metadata has offence and quarter dimensions but no geography dimension.",
      can_generate_area_crime_signal: false,
      required_next_step:
        "Find a CSO/PxStat Recorded Crime table with Garda geography or joinable regional geography."
    };
  }

  if (tableId === "CJA07") {
    return {
      status: "possible_fine_geography_context_candidate",
      reason:
        "Expected to have Garda Station geography. It may support fine-grained annual context, but needs station-to-area mapping and rate normalization.",
      can_generate_area_crime_signal: false,
      required_next_step:
        "Review live dimensions, station coverage, annual update cadence, and station-to-postal-district matching."
    };
  }

  if (tableId === "CJQ05") {
    return {
      status: "parent_geography_context_candidate",
      reason:
        "Expected to have Garda Region geography with offence and quarter dimensions, but Garda Region is too coarse for Dublin postal districts.",
      can_generate_area_crime_signal: false,
      required_next_step:
        "Use only as a low-confidence parent context unless no finer geography is available."
    };
  }

  if (tableId === "CJQ06") {
    return {
      status: "best_current_area_signal_candidate",
      reason:
        "Expected to have Garda Division, Type of Offence, and Quarter dimensions. This is the best current candidate for the first crime_rate_signal, pending geography join and rate normalization.",
      can_generate_area_crime_signal: true,
      required_next_step:
        "Build Garda Division to displayed area mapping, define offence-group weighting, and calculate latest 4-quarter rates."
    };
  }

  if (tableId === "CJQ07") {
    return {
      status: "not_sufficient_for_area_signal",
      reason:
        "Live metadata has a Garda Region dimension, but the table is limited to Fraud, Deception & Related offences and geography is too coarse for Dublin postal districts.",
      can_generate_area_crime_signal: false,
      required_next_step:
        "Use only as a caveat/context candidate unless a broader offence table with finer geography is found."
    };
  }

  if (tableId === "CJQ08") {
    return {
      status: "fraud_context_candidate",
      reason:
        "Expected to have Garda Division and Quarter dimensions, but covers only Fraud, Deception & Related offences.",
      can_generate_area_crime_signal: false,
      required_next_step:
        "Use as a caveat/context source for fraud-specific notes, not as the broad area crime signal."
    };
  }

  return {
    status:
      hasAreaOrRegion && hasQuarter && hasOffence
        ? "candidate_for_area_signal"
        : "needs_manual_review",
    reason: "Automatically reviewed from live JSON-stat dimensions.",
    can_generate_area_crime_signal: hasAreaOrRegion && hasQuarter && hasOffence,
    required_next_step: "Review table dimensions and geography join quality."
  };
}

function getProcessedSignalStatus(candidateTables, refreshAttempted) {
  if (!refreshAttempted) {
    return "candidate_tables_registered_offline";
  }

  const fetchedTables = candidateTables.filter(
    (table) => table.import_status === "fetched"
  );
  const usableTables = fetchedTables.filter(
    (table) => table.review_decision?.can_generate_area_crime_signal
  );

  if (usableTables.length > 0) {
    return "candidate_tables_reviewed_area_signal_candidate_found";
  }

  if (fetchedTables.length > 0) {
    return "candidate_tables_reviewed_no_area_signal_source_selected";
  }

  return "candidate_tables_refresh_failed";
}
