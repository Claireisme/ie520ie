import fs from "node:fs";

const smallAreaLayerUrl =
  "https://services-eu1.arcgis.com/BuS9rtTsYEV5C0xh/arcgis/rest/services/SMALL_AREA_2022_Genralised_20m_view/FeatureServer/0";
const gardaDivisionLayerUrl =
  "https://services2.arcgis.com/7PnQ6FpwxNXZjOqd/arcgis/rest/services/GARDA_DIVISIONS_30092025_ITM/FeatureServer/0";

const selectedBoundariesPath = new URL(
  "../data/processed/gda-display-boundaries.selected.geojson",
  import.meta.url
);
const boundarySelectionPath = new URL(
  "../data/processed/gda-display-boundary-selection.json",
  import.meta.url
);
const smallAreaOutputPath = new URL(
  "../data/raw/boundaries/small-area-2022-gda-bbox.geojson",
  import.meta.url
);
const gardaOutputPath = new URL(
  "../data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/gda-boundary-bbox-prep.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");
const selectedBoundaries = JSON.parse(
  fs.readFileSync(selectedBoundariesPath, "utf8")
);
const boundarySelection = JSON.parse(fs.readFileSync(boundarySelectionPath, "utf8"));

if (
  selectedBoundaries.type !== "FeatureCollection" ||
  selectedBoundaries.features.length === 0
) {
  throw new Error("GDA selected display boundaries must be a non-empty GeoJSON FeatureCollection.");
}

const bbox = padBbox(featureCollectionBboxItmAsWgs84(selectedBoundaries), 0.08);
const fallbackCandidates = boundarySelection.candidate_selections
  .filter((candidate) => candidate.status === "needs_fallback_boundary")
  .map((candidate) => ({
    candidate_id: candidate.candidate_id,
    status: "fallback_boundary_required",
    reason: candidate.fallback_reason,
    recommended_sources: [
      "existing Dublin postcode / Eircode routing-key boundary where already reviewed",
      "Local Electoral Area boundary",
      "Electoral Division cluster",
      "manual review only if official/open boundary source is unsuitable"
    ],
    publish_to_map: false
  }));

fs.mkdirSync(new URL("../data/raw/boundaries/", import.meta.url), {
  recursive: true
});
fs.mkdirSync(new URL("../data/processed/", import.meta.url), {
  recursive: true
});

let smallAreaStatus = cacheStatus(smallAreaOutputPath);
let gardaStatus = cacheStatus(gardaOutputPath);

if (shouldRefresh || !fs.existsSync(smallAreaOutputPath)) {
  const smallAreas = await fetchSmallAreasForBbox(bbox);
  fs.writeFileSync(smallAreaOutputPath, `${JSON.stringify(smallAreas, null, 2)}\n`);
  smallAreaStatus = cacheStatus(smallAreaOutputPath, smallAreas.features.length);
}

if (shouldRefresh || !fs.existsSync(gardaOutputPath)) {
  const gardaDivisions = await fetchGardaDivisionsForBbox(bbox);
  fs.writeFileSync(gardaOutputPath, `${JSON.stringify(gardaDivisions, null, 2)}\n`);
  gardaStatus = cacheStatus(gardaOutputPath, gardaDivisions.features.length);
}

const smallAreaCache = JSON.parse(fs.readFileSync(smallAreaOutputPath, "utf8"));
const gardaCache = JSON.parse(fs.readFileSync(gardaOutputPath, "utf8"));

const output = {
  version: "gda_boundary_bbox_prep_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  expansion_step: {
    step: 3,
    total_steps: 6,
    status: "complete",
    next_step: "rebuild_denominators_and_overlaps_for_gda"
  },
  source_display_boundaries:
    "data/processed/gda-display-boundaries.selected.geojson",
  bbox_wgs84: bbox,
  fallback_boundary_strategy: {
    status:
      fallbackCandidates.length > 0
        ? "fallback_boundaries_required_before_map_publication"
        : "no_fallback_boundaries_required",
    candidate_count: fallbackCandidates.length,
    candidates: fallbackCandidates
  },
  boundary_caches: {
    small_area: {
      ...smallAreaStatus,
      source: smallAreaLayerUrl,
      path: "data/raw/boundaries/small-area-2022-gda-bbox.geojson",
      feature_count: smallAreaCache.features.length
    },
    garda_division: {
      ...gardaStatus,
      source: gardaDivisionLayerUrl,
      path: "data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson",
      feature_count: gardaCache.features.length
    }
  },
  caveats: [
    "This step prepares raw GDA boundary caches only; it does not publish new GDA areas to the map.",
    "Selected GDA display boundaries are CSO Urban Area ITM geometries; they still need WGS84 conversion before map publication.",
    "Fallback boundary candidates must be resolved before Dublin-suburb GDA candidates can be shown as distinct display areas."
  ]
};

fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

console.log(
  `Prepared GDA bbox ${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}.`
);
console.log(
  `Cached ${smallAreaCache.features.length} Small Areas and ${gardaCache.features.length} Garda divisions for GDA.`
);
console.log(`${fallbackCandidates.length} fallback boundary candidates remain.`);

async function fetchSmallAreasForBbox(bboxWgs84) {
  const allFeatures = [];
  let offset = 0;
  const pageSize = 2000;

  while (true) {
    const params = new URLSearchParams({
      where: "1=1",
      geometry: JSON.stringify({
        xmin: bboxWgs84.minLon,
        ymin: bboxWgs84.minLat,
        xmax: bboxWgs84.maxLon,
        ymax: bboxWgs84.maxLat,
        spatialReference: { wkid: 4326 }
      }),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      outFields: "OBJECTID,SA_PUB2022,SA_GEOGID_2022,COUNTY_ENGLISH,Shape__Area",
      returnGeometry: "true",
      outSR: "4326",
      f: "geojson",
      resultOffset: String(offset),
      resultRecordCount: String(pageSize)
    });
    const response = await fetch(`${smallAreaLayerUrl}/query?${params.toString()}`);

    if (!response.ok) {
      throw new Error(`Unable to fetch GDA Small Area boundaries: HTTP ${response.status}`);
    }

    const page = await response.json();
    allFeatures.push(...(page.features ?? []));

    if (!page.properties?.exceededTransferLimit || (page.features ?? []).length === 0) {
      break;
    }

    offset += pageSize;
  }

  return {
    type: "FeatureCollection",
    source: smallAreaLayerUrl,
    query_bbox: bboxWgs84,
    features: allFeatures
  };
}

async function fetchGardaDivisionsForBbox(bboxWgs84) {
  const params = new URLSearchParams({
    where: "1=1",
    geometry: JSON.stringify({
      xmin: bboxWgs84.minLon,
      ymin: bboxWgs84.minLat,
      xmax: bboxWgs84.maxLon,
      ymax: bboxWgs84.maxLat,
      spatialReference: { wkid: 4326 }
    }),
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "FID,Division,Division_C,Pop_by_Div,Area_sq_km,Shape__Area",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
    resultRecordCount: "200"
  });
  const response = await fetch(`${gardaDivisionLayerUrl}/query?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Unable to fetch GDA Garda Division boundaries: HTTP ${response.status}`);
  }

  const geojson = await response.json();

  return {
    type: "FeatureCollection",
    source: gardaDivisionLayerUrl,
    query_bbox: bboxWgs84,
    features: geojson.features ?? []
  };
}

function featureCollectionBboxItmAsWgs84(collection) {
  const points = collection.features.flatMap((feature) =>
    outerRings(feature.geometry).flatMap((ring) =>
      ring.map(([easting, northing]) => itmToWgs84(easting, northing))
    )
  );

  return {
    minLon: Math.min(...points.map((point) => point[0])),
    minLat: Math.min(...points.map((point) => point[1])),
    maxLon: Math.max(...points.map((point) => point[0])),
    maxLat: Math.max(...points.map((point) => point[1]))
  };
}

function padBbox(bbox, paddingDegrees) {
  return {
    minLon: Number((bbox.minLon - paddingDegrees).toFixed(6)),
    minLat: Number((bbox.minLat - paddingDegrees).toFixed(6)),
    maxLon: Number((bbox.maxLon + paddingDegrees).toFixed(6)),
    maxLat: Number((bbox.maxLat + paddingDegrees).toFixed(6))
  };
}

function outerRings(geometry) {
  if (geometry.type === "Polygon") {
    return [geometry.coordinates[0]];
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.map((polygon) => polygon[0]);
  }

  return [];
}

function cacheStatus(path, featureCount = null) {
  return {
    cache_exists: fs.existsSync(path),
    feature_count: featureCount,
    refresh_attempted: shouldRefresh
  };
}

function itmToWgs84(easting, northing) {
  const a = 6378137;
  const f = 1 / 298.257222101;
  const b = a * (1 - f);
  const e2 = 1 - (b * b) / (a * a);
  const n = (a - b) / (a + b);
  const lat0 = degreesToRadians(53.5);
  const lon0 = degreesToRadians(-8);
  const e0 = 600000;
  const n0 = 750000;
  const f0 = 0.99982;
  const northingDelta = northing - n0;
  let lat = lat0 + northingDelta / (a * f0);
  let meridional = meridionalArc(lat, lat0, b, f0, n);

  while (Math.abs(northingDelta - meridional) >= 0.00001) {
    lat += (northingDelta - meridional) / (a * f0);
    meridional = meridionalArc(lat, lat0, b, f0, n);
  }

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);
  const nu = (a * f0) / Math.sqrt(1 - e2 * sinLat ** 2);
  const rho =
    (a * f0 * (1 - e2)) / Math.pow(1 - e2 * sinLat ** 2, 1.5);
  const eta2 = nu / rho - 1;
  const dE = easting - e0;

  const latRad =
    lat -
    (tanLat / (2 * rho * nu)) * dE ** 2 +
    (tanLat / (24 * rho * nu ** 3)) *
      (5 + 3 * tanLat ** 2 + eta2 - 9 * tanLat ** 2 * eta2) *
      dE ** 4 -
    (tanLat / (720 * rho * nu ** 5)) *
      (61 + 90 * tanLat ** 2 + 45 * tanLat ** 4) *
      dE ** 6;
  const lonRad =
    lon0 +
    dE / (nu * cosLat) -
    ((nu / rho + 2 * tanLat ** 2) / (6 * nu ** 3 * cosLat)) * dE ** 3 +
    ((5 + 28 * tanLat ** 2 + 24 * tanLat ** 4) /
      (120 * nu ** 5 * cosLat)) *
      dE ** 5;

  return [
    Number(radiansToDegrees(lonRad).toFixed(8)),
    Number(radiansToDegrees(latRad).toFixed(8))
  ];
}

function meridionalArc(lat, lat0, b, f0, n) {
  return (
    b *
    f0 *
    ((1 + n + (5 / 4) * n ** 2 + (5 / 4) * n ** 3) * (lat - lat0) -
      (3 * n + 3 * n ** 2 + (21 / 8) * n ** 3) *
        Math.sin(lat - lat0) *
        Math.cos(lat + lat0) +
      ((15 / 8) * n ** 2 + (15 / 8) * n ** 3) *
        Math.sin(2 * (lat - lat0)) *
        Math.cos(2 * (lat + lat0)) -
      (35 / 24) *
        n ** 3 *
        Math.sin(3 * (lat - lat0)) *
        Math.cos(3 * (lat + lat0)))
  );
}

function degreesToRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function radiansToDegrees(radians) {
  return (radians * 180) / Math.PI;
}
