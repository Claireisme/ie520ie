import fs from "node:fs";

const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const outputPath = new URL(
  "../data/processed/area-denominators.json",
  import.meta.url
);
const rawStatusPath = new URL(
  "../data/raw/cso/saps-population-source-status.json",
  import.meta.url
);
const rawSapsCsvPath = new URL(
  "../data/raw/cso/saps-2022-small-area.csv",
  import.meta.url
);
const populationIndexPath = new URL(
  "../data/processed/saps-small-area-population-index.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");
const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));
fs.mkdirSync(new URL("../data/raw/cso/", import.meta.url), { recursive: true });

const sourceCandidates = [
  {
    id: "cso_census_2022_saps_page",
    name: "CSO Census 2022 Small Area Population Statistics",
    url: "https://www.cso.ie/en/census/census2022/census2022smallareapopulationstatistics/",
    role: "official_source_page",
    status: "selected_primary_source_page"
  },
  {
    id: "cso_saps_2022_small_area_csv",
    name: "CSO Small Areas 2022 SAPS CSV",
    url: "https://www.cso.ie/en/media/csoie/census/census2022/SAPS_2022_Small_Area_UR_171024.csv",
    role: "machine_readable_population_source",
    status: "selected_primary_machine_source"
  },
  {
    id: "arcgis_small_area_population_2022_feature_server",
    name: "Small_Area_Population_2022 FeatureServer",
    url: "https://services2.arcgis.com/WRtfelnPg3R7bCEW/arcgis/rest/services/Small_Area_Population_2022/FeatureServer/0",
    role: "machine_readable_population_candidate",
    status: "candidate_pending_display_area_probe"
  }
];

const sourceStatus = {
  version: "saps_population_source_status_v1",
  generated_at: new Date().toISOString(),
  refresh_attempted: shouldRefresh,
  production_ready: false,
  notes: [
    "T1_1AGETT is the target total population field when a suitable SAPS source is confirmed.",
    "A candidate source is not accepted unless it covers the current display areas or can be joined through official boundaries."
  ],
  candidates: []
};

for (const candidate of sourceCandidates) {
  const record = {
    ...candidate,
    probe_status: shouldRefresh ? "pending_probe" : "not_probed_offline_mode",
    field_summary: null,
    display_area_probe: [],
    error: null
  };

  if (candidate.id === "cso_saps_2022_small_area_csv") {
    try {
      const downloaded = shouldRefresh || !fs.existsSync(rawSapsCsvPath);
      if (downloaded) {
        await downloadFile(candidate.url, rawSapsCsvPath);
      }

      const populationIndex = buildPopulationIndex(rawSapsCsvPath, downloaded);
      fs.writeFileSync(
        populationIndexPath,
        `${JSON.stringify(populationIndex, null, 2)}\n`
      );

      record.probe_status = "download_ready";
      record.field_summary = populationIndex.field_summary;
      record.row_count = populationIndex.row_count;
      record.total_population = populationIndex.total_population;
      record.raw_cache = "data/raw/cso/saps-2022-small-area.csv";
      record.processed_index = "data/processed/saps-small-area-population-index.json";
    } catch (error) {
      record.probe_status = "probe_failed";
      record.error = error instanceof Error ? error.message : String(error);
    }
  }

  if (
    shouldRefresh &&
    candidate.id === "arcgis_small_area_population_2022_feature_server"
  ) {
    try {
      const metadata = await fetchJson(`${candidate.url}?f=json`);
      record.field_summary = summarizeFields(metadata.fields ?? []);
      record.display_area_probe = await Promise.all(
        areas.features.map(async (feature) => {
          const bbox = featureBbox(feature);
          const count = await queryCandidateCount(candidate.url, bbox);
          return {
            area_id: feature.properties.id,
            area_name: feature.properties.name,
            intersecting_small_area_count: count
          };
        })
      );
      record.probe_status = record.display_area_probe.some(
        (area) => area.intersecting_small_area_count > 0
      )
        ? "candidate_has_display_area_coverage"
        : "candidate_no_display_area_coverage";
    } catch (error) {
      record.probe_status = "probe_failed";
      record.error = error instanceof Error ? error.message : String(error);
    }
  }

  sourceStatus.candidates.push(record);
}

fs.writeFileSync(rawStatusPath, `${JSON.stringify(sourceStatus, null, 2)}\n`);

const acceptedMachineSource = sourceStatus.candidates.find(
  (candidate) => candidate.id === "cso_saps_2022_small_area_csv" &&
    candidate.probe_status === "download_ready"
);
const acceptedSpatialSource = sourceStatus.candidates.find(
  (candidate) => candidate.probe_status === "candidate_has_display_area_coverage"
);

const denominators = {
  version: "area_denominators_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  source_status: acceptedMachineSource
    ? "population_source_imported_pending_boundary_overlap"
    : shouldRefresh
      ? "source_probe_complete_no_display_area_population_join"
      : "source_selected_pending_import",
  source_probe: "data/raw/cso/saps-population-source-status.json",
  preferred_source: {
    id: "cso_census_2022_saps",
    name: "CSO Census 2022 Small Area Population Statistics",
    url: "https://www.cso.ie/en/census/census2022/census2022smallareapopulationstatistics/",
    role: "resident_population_denominator",
    notes:
      "Use SAPS CSV/PxStat population fields and boundary overlap to aggregate population to displayed areas or Garda geography."
  },
  denominator_policy: {
    primary_denominator: "resident_population",
    fallback_denominators: [
      "garda_division_population_estimate",
      "daytime_activity_proxy",
      "area_km2"
    ],
    rate_unit: "incidents_per_1000_people",
    notes:
      "Do not divide Garda Division counts by postal district population unless the geography has been apportioned by boundary overlap."
  },
  areas: areas.features.map((feature) => ({
    area_id: feature.properties.id,
    area_name: feature.properties.name,
    display_geography: feature.properties.type,
    resident_population: null,
    daytime_population_proxy: null,
    area_km2: null,
    denominator_status: acceptedMachineSource
      ? "saps_population_imported_pending_area_overlap"
      : "pending_suitable_cso_saps_download_or_boundary_join",
    source_ids: ["cso_census_2022_saps"],
    confidence: acceptedMachineSource ? 0.2 : 0,
    caveats: [
      acceptedMachineSource
        ? "Official SAPS Small Area population CSV is cached locally, but has not yet been spatially joined to this display area."
        : "No denominator has been joined to this display area yet.",
      "Population must be aggregated from official geography or apportioned by reviewed boundary overlap."
    ],
    supporting_status: {
      population_index: acceptedMachineSource
        ? "data/processed/saps-small-area-population-index.json"
        : null,
      spatial_candidate_status: acceptedSpatialSource
        ? "display_area_coverage_found"
        : "no_display_area_feature_server_coverage"
    }
  }))
};

fs.writeFileSync(outputPath, `${JSON.stringify(denominators, null, 2)}\n`);
console.log(
  `Wrote ${denominators.areas.length} pending area denominator rows.`
);

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

async function downloadFile(url, destination) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const text = await response.text();
  fs.writeFileSync(destination, text);
}

function buildPopulationIndex(csvPath, downloaded) {
  const csv = fs.readFileSync(csvPath, "utf8");
  const rows = csv.trimEnd().split(/\r?\n/);
  const headers = parseCsvLine(rows[0]);
  const headerIndex = new Map(headers.map((header, index) => [header, index]));
  const requiredHeaders = ["GUID", "GEOGID", "GEOGDESC", "T1_1AGETT"];

  for (const header of requiredHeaders) {
    if (!headerIndex.has(header)) {
      throw new Error(`SAPS CSV missing required header: ${header}`);
    }
  }

  const smallAreas = [];
  let totalPopulation = 0;
  let nationalSummary = null;

  for (const line of rows.slice(1)) {
    if (!line.trim()) {
      continue;
    }

    const fields = parseCsvLine(line);
    const population = Number(fields[headerIndex.get("T1_1AGETT")] ?? 0);
    const record = {
      guid: fields[headerIndex.get("GUID")],
      geogid: fields[headerIndex.get("GEOGID")],
      geogdesc: fields[headerIndex.get("GEOGDESC")],
      resident_population: population
    };

    if (record.guid === "IE0" || record.geogid === "Ireland") {
      nationalSummary = record;
      continue;
    }

    smallAreas.push(record);
    totalPopulation += population;
  }

  return {
    version: "saps_small_area_population_index_v1",
    generated_at: new Date().toISOString(),
    production_ready: false,
    source: {
      id: "cso_saps_2022_small_area_csv",
      name: "CSO Small Areas 2022 SAPS CSV",
      url: "https://www.cso.ie/en/media/csoie/census/census2022/SAPS_2022_Small_Area_UR_171024.csv",
      cached_path: "data/raw/cso/saps-2022-small-area.csv",
      cache_refreshed: downloaded
    },
    row_count: smallAreas.length,
    total_population: totalPopulation,
    national_summary: nationalSummary,
    sanity_checks: {
      small_area_count_matches_cso_page: smallAreas.length === 18919,
      small_area_total_matches_national_summary:
        nationalSummary?.resident_population === totalPopulation
    },
    field_summary: {
      field_count: headers.length,
      has_total_population_field: headerIndex.has("T1_1AGETT"),
      has_small_area_id_field: headerIndex.has("GEOGID"),
      target_fields: requiredHeaders
    },
    join_policy: {
      key: "GEOGID",
      denominator_field: "T1_1AGETT",
      next_step:
        "Join GEOGID to official Small Area boundaries, then aggregate to display areas by boundary overlap."
    },
    sample: smallAreas.slice(0, 5),
    small_areas: smallAreas
  };
}

function parseCsvLine(line) {
  const values = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      values.push(current);
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current);
  return values;
}

async function queryCandidateCount(baseUrl, bbox) {
  const params = new URLSearchParams({
    where: "1=1",
    geometry: JSON.stringify({
      xmin: bbox.minX,
      ymin: bbox.minY,
      xmax: bbox.maxX,
      ymax: bbox.maxY,
      spatialReference: { wkid: 3857 }
    }),
    geometryType: "esriGeometryEnvelope",
    inSR: "3857",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "OBJECTID,SA_PUB2022,COUNTY_ENG,T1_1AGETT",
    returnGeometry: "false",
    returnCountOnly: "true",
    f: "json"
  });
  const result = await fetchJson(`${baseUrl}/query?${params.toString()}`);
  return Number(result.count ?? 0);
}

function summarizeFields(fields) {
  const names = new Set(fields.map((field) => field.name));
  return {
    field_count: fields.length,
    has_total_population_field: names.has("T1_1AGETT"),
    has_small_area_id_field: names.has("SA_PUB2022"),
    has_county_field: names.has("COUNTY_ENG"),
    target_fields: fields
      .filter((field) =>
        ["SA_PUB2022", "COUNTY_ENG", "T1_1AGETT"].includes(field.name)
      )
      .map((field) => ({
        name: field.name,
        type: field.type,
        alias: field.alias
      }))
  };
}

function featureBbox(feature) {
  const coordinates =
    feature.geometry.type === "MultiPolygon"
      ? feature.geometry.coordinates.flat(2)
      : feature.geometry.coordinates.flat();
  const projected = coordinates.map(([lon, lat]) => lonLatToWebMercator(lon, lat));
  return {
    minX: Math.min(...projected.map(([x]) => x)),
    minY: Math.min(...projected.map(([, y]) => y)),
    maxX: Math.max(...projected.map(([x]) => x)),
    maxY: Math.max(...projected.map(([, y]) => y))
  };
}

function lonLatToWebMercator(lon, lat) {
  const x = (lon * 20037508.34) / 180;
  const y =
    (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180)) *
    (20037508.34 / 180);
  return [x, y];
}
