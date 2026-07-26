import fs from "node:fs";

const rawPath = new URL(
  "../data/raw/boundaries/gda-display-boundaries.geojson",
  import.meta.url
);
const selectionPath = new URL(
  "../data/processed/gda-display-boundary-selection.json",
  import.meta.url
);
const selectedGeojsonPath = new URL(
  "../data/processed/gda-display-boundaries.selected.geojson",
  import.meta.url
);

const downloadUrl =
  "https://data-osi.opendata.arcgis.com/api/download/v1/items/5468708d36454d1f95a3ff23cbaeb2f5/geojson?layers=5";
const shouldRefresh = process.argv.includes("--refresh");

const candidateMatches = [
  {
    candidate_id: "gda-fingal-swords",
    match_names: ["Swords"],
    source_county: "Dublin"
  },
  {
    candidate_id: "gda-fingal-malahide-portmarnock",
    match_names: ["Malahide", "Portmarnock"],
    source_county: "Dublin"
  },
  {
    candidate_id: "gda-fingal-balbriggan-skerries",
    match_names: ["Balbriggan", "Skerries"],
    source_county: "Dublin"
  },
  {
    candidate_id: "gda-south-dublin-tallaght",
    match_names: [],
    source_county: "Dublin",
    fallback_reason:
      "Tallaght is absorbed into the Dublin city and suburbs Built Up Area and needs a finer fallback boundary."
  },
  {
    candidate_id: "gda-south-dublin-clondalkin",
    match_names: [],
    source_county: "Dublin",
    fallback_reason:
      "Clondalkin is absorbed into the Dublin city and suburbs Built Up Area and needs a finer fallback boundary."
  },
  {
    candidate_id: "gda-dlr-dun-laoghaire-blackrock",
    match_names: [],
    source_county: "Dublin",
    fallback_reason:
      "Dun Laoghaire and Blackrock are absorbed into the Dublin city and suburbs Built Up Area and need a finer fallback boundary."
  },
  {
    candidate_id: "gda-dlr-dundrum-sandyford",
    match_names: [],
    source_county: "Dublin",
    fallback_reason:
      "Dundrum and Sandyford are absorbed into the Dublin city and suburbs Built Up Area and need a finer fallback boundary."
  },
  {
    candidate_id: "gda-kildare-naas-newbridge",
    match_names: ["Naas", "Newbridge"],
    source_county: "Kildare"
  },
  {
    candidate_id: "gda-kildare-maynooth-leixlip-celbridge",
    match_names: ["Maynooth", "Leixlip", "Celbridge"],
    source_county: "Kildare"
  },
  {
    candidate_id: "gda-meath-navan",
    match_names: ["Navan"],
    source_county: "Meath"
  },
  {
    candidate_id: "gda-meath-ashbourne-ratoath-dunboyne",
    match_names: ["Ashbourne", "Ratoath", "Dunboyne"],
    source_county: "Meath"
  },
  {
    candidate_id: "gda-wicklow-bray-greystones",
    match_names: ["Bray", "Greystones-Delgany"],
    source_county: "Wicklow"
  },
  {
    candidate_id: "gda-wicklow-wicklow-arklow",
    match_names: ["Wicklow", "Arklow"],
    source_county: "Wicklow"
  }
];

if (shouldRefresh) {
  console.log("Refreshing GDA display boundary cache from CSO Urban Areas...");
  const response = await fetch(downloadUrl, {
    redirect: "follow"
  });

  if (!response.ok) {
    throw new Error(`Failed to download GDA display boundaries: ${response.status}`);
  }

  fs.mkdirSync(new URL("../data/raw/boundaries/", import.meta.url), {
    recursive: true
  });
  fs.writeFileSync(rawPath, await response.text());
}

if (!fs.existsSync(rawPath)) {
  throw new Error(
    "Missing data/raw/boundaries/gda-display-boundaries.geojson. Run this script with --refresh or download the selected source first."
  );
}

const raw = JSON.parse(fs.readFileSync(rawPath, "utf8"));

if (raw.type !== "FeatureCollection" || !Array.isArray(raw.features)) {
  throw new Error("GDA display boundary cache must be a GeoJSON FeatureCollection.");
}

const featureByNameAndCounty = new Map(
  raw.features.map((feature) => [
    `${feature.properties?.URBAN_AREA_NAME ?? ""}|${feature.properties?.COUNTY ?? ""}`,
    feature
  ])
);

const selectedFeatures = [];
const candidateSelections = [];

for (const candidate of candidateMatches) {
  const matches = [];
  const missing = [];

  for (const name of candidate.match_names) {
    const feature = featureByNameAndCounty.get(`${name}|${candidate.source_county}`);

    if (feature) {
      const selectedFeature = {
        ...feature,
        properties: {
          ...feature.properties,
          gda_candidate_id: candidate.candidate_id,
          display_boundary_source_id: "cso_urban_areas_2022_generalised_20m",
          geometry_crs: "EPSG:2157 Irish Transverse Mercator"
        }
      };
      selectedFeatures.push(selectedFeature);
      matches.push({
        urban_area_name: feature.properties.URBAN_AREA_NAME,
        urban_area_code: feature.properties.URBAN_AREA_CODE,
        county: feature.properties.COUNTY,
        object_id: feature.properties.OBJECTID
      });
    } else {
      missing.push(name);
    }
  }

  candidateSelections.push({
    candidate_id: candidate.candidate_id,
    source_county: candidate.source_county,
    requested_names: candidate.match_names,
    matched_count: matches.length,
    matches,
    missing_names: missing,
    status:
      matches.length > 0 && missing.length === 0
        ? "display_boundary_cached"
        : matches.length > 0
          ? "partial_display_boundary_cached"
          : "needs_fallback_boundary",
    fallback_reason: candidate.fallback_reason ?? null,
    production_ready: false
  });
}

const selection = {
  version: "gda_display_boundary_selection_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  selected_source: {
    id: "cso_urban_areas_2022_generalised_20m",
    name: "CSO Urban Areas - National Statistical Boundaries - 2022 - Generalised 20m",
    publisher: "Tailte Eireann / Central Statistics Office Ireland",
    role: "gda_town_level_display_boundary_candidate",
    url: "https://data.gov.ie/dataset/cso-urban-areas-national-statistical-boundaries-2022-generalised-20m",
    download_url: downloadUrl,
    license: "CC-BY-4.0",
    raw_cache: "data/raw/boundaries/gda-display-boundaries.geojson",
    selected_geojson: "data/processed/gda-display-boundaries.selected.geojson",
    geometry_crs: "EPSG:2157 Irish Transverse Mercator",
    notes: [
      "Selected as the first GDA town-level display boundary source.",
      "Geometry must be converted to WGS84 before publishing to the Leaflet map.",
      "Large Dublin suburbs absorbed into Dublin city and suburbs require a fallback boundary such as Eircode routing keys, LEAs, or ED clusters."
    ]
  },
  summary: {
    raw_feature_count: raw.features.length,
    candidate_count: candidateSelections.length,
    cached_candidate_count: candidateSelections.filter(
      (candidate) => candidate.status === "display_boundary_cached"
    ).length,
    partial_candidate_count: candidateSelections.filter(
      (candidate) => candidate.status === "partial_display_boundary_cached"
    ).length,
    fallback_needed_count: candidateSelections.filter(
      (candidate) => candidate.status === "needs_fallback_boundary"
    ).length,
    selected_feature_count: selectedFeatures.length
  },
  candidate_selections: candidateSelections,
  next_action:
    "Select fallback boundaries for Dublin-suburb candidates absorbed into Dublin city and suburbs, then expand Small Area and Garda boundary bbox."
};

fs.mkdirSync(new URL("../data/processed/", import.meta.url), {
  recursive: true
});
fs.writeFileSync(selectionPath, `${JSON.stringify(selection, null, 2)}\n`);
fs.writeFileSync(
  selectedGeojsonPath,
  `${JSON.stringify(
    {
      type: "FeatureCollection",
      name: "gda_display_boundaries_selected_cso_urban_areas_2022_itm",
      crs: {
        type: "name",
        properties: {
          name: "EPSG:2157"
        }
      },
      features: selectedFeatures
    },
    null,
    2
  )}\n`
);

console.log(
  `Selected ${selectedFeatures.length} Urban Area features for ${selection.summary.cached_candidate_count} complete GDA candidates.`
);
console.log(
  `${selection.summary.fallback_needed_count} candidates need fallback boundaries before map publication.`
);
