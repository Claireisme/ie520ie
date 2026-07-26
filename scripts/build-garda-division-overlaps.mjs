import fs from "node:fs";
import {
  clipPolygon,
  featureCollectionBbox,
  geometryTriangleMetrics,
  outerRings,
  projectRing,
  ringArea
} from "./geometry-utils.mjs";

const gardaDivisionLayerUrl =
  "https://services2.arcgis.com/7PnQ6FpwxNXZjOqd/arcgis/rest/services/GARDA_DIVISIONS_30092025_ITM/FeatureServer/0";
const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const rawGeojsonPath = new URL(
  "../data/raw/boundaries/garda-divisions-2025-dublin-bbox.geojson",
  import.meta.url
);
const overlapOutputPath = new URL(
  "../data/processed/garda-division-display-overlaps.json",
  import.meta.url
);
const crosswalkPath = new URL(
  "../data/processed/geography-crosswalk.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");
const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));

fs.mkdirSync(new URL("../data/raw/boundaries/", import.meta.url), {
  recursive: true
});

if (shouldRefresh || !fs.existsSync(rawGeojsonPath)) {
  const geojson = await fetchGardaDivisionsForDisplayExtent(areas);
  fs.writeFileSync(rawGeojsonPath, `${JSON.stringify(geojson, null, 2)}\n`);
}

const gardaDivisionsGeojson = JSON.parse(fs.readFileSync(rawGeojsonPath, "utf8"));
const overlapRows = [];

for (const area of areas.features) {
  const displayMetrics = geometryTriangleMetrics(area.geometry);
  const displayAreaM2 = displayMetrics.areaM2;
  const divisionOverlaps = [];

  for (const division of gardaDivisionsGeojson.features) {
    let intersectionAreaM2 = 0;
    let divisionProjectedAreaM2 = 0;

    for (const ring of outerRings(division.geometry)) {
      const projectedRing = projectRing(ring);
      divisionProjectedAreaM2 += Math.abs(ringArea(projectedRing));

      for (const displayTriangle of displayMetrics.triangles) {
        const clipped = clipPolygon(projectedRing, displayTriangle);
        if (clipped.length >= 3) {
          intersectionAreaM2 += Math.abs(ringArea(clipped));
        }
      }

      if (
        intersectionAreaM2 <= 0 &&
        displayRingCenterIsInsideSourceRing(displayMetrics.projectedRings, projectedRing)
      ) {
        intersectionAreaM2 = displayAreaM2;
      }
    }

    if (intersectionAreaM2 <= 0 || divisionProjectedAreaM2 <= 0) {
      continue;
    }

    divisionOverlaps.push({
      garda_division_code_2025: String(division.properties.Division_C ?? ""),
      garda_division_name_2025: division.properties.Division,
      garda_division_population_2025: division.properties.Pop_by_Div ?? null,
      garda_division_area_km2_2025: division.properties.Area_sq_km ?? null,
      overlap_area_m2: Number(intersectionAreaM2.toFixed(2)),
      overlap_percent_of_display_area: Number(
        ((intersectionAreaM2 / displayAreaM2) * 100).toFixed(2)
      ),
      overlap_percent_of_garda_division: Number(
        ((intersectionAreaM2 / divisionProjectedAreaM2) * 100).toFixed(4)
      )
    });
  }

  const coveredAreaM2 = divisionOverlaps.reduce(
    (total, overlap) => total + overlap.overlap_area_m2,
    0
  );
  const sortedOverlaps = divisionOverlaps.sort(
    (a, b) => b.overlap_area_m2 - a.overlap_area_m2
  );
  const primary = sortedOverlaps[0] ?? null;

  overlapRows.push({
    area_id: area.properties.id,
    area_name: area.properties.name,
    display_geography: area.properties.type,
    display_area_m2: Number(displayAreaM2.toFixed(2)),
    covered_garda_intersection_m2: Number(coveredAreaM2.toFixed(2)),
    coverage_percent_of_display_area: Number(
      ((coveredAreaM2 / displayAreaM2) * 100).toFixed(2)
    ),
    primary_garda_division_code_2025: primary?.garda_division_code_2025 ?? null,
    primary_garda_division_name_2025: primary?.garda_division_name_2025 ?? null,
    primary_overlap_percent_of_display_area:
      primary?.overlap_percent_of_display_area ?? null,
    overlap_method: "garda_division_polygon_intersection_2025",
    source_geography_status: "garda_2025_operating_model_not_cjq06_code_system",
    status:
      sortedOverlaps.length > 0
        ? "computed_from_garda_2025_boundary_overlap"
        : "no_garda_division_overlap_found",
    overlaps: sortedOverlaps
  });
}

function displayRingCenterIsInsideSourceRing(displayRings, sourceRing) {
  return displayRings.some((displayRing) =>
    pointInProjectedRing(projectedRingCenter(displayRing), sourceRing)
  );
}

function projectedRingCenter(ring) {
  const uniqueRing = removeClosingPoint(ring);
  const total = uniqueRing.reduce(
    (sum, point) => ({
      x: sum.x + point[0],
      y: sum.y + point[1]
    }),
    { x: 0, y: 0 }
  );

  return [total.x / uniqueRing.length, total.y / uniqueRing.length];
}

function pointInProjectedRing(point, ring) {
  let inside = false;

  for (let current = 0, previous = ring.length - 1; current < ring.length; previous = current++) {
    const currentX = ring[current][0];
    const currentY = ring[current][1];
    const previousX = ring[previous][0];
    const previousY = ring[previous][1];
    const crossesY = currentY > point[1] !== previousY > point[1];
    const intersectionX =
      ((previousX - currentX) * (point[1] - currentY)) /
        (previousY - currentY) +
      currentX;

    if (crossesY && point[0] < intersectionX) {
      inside = !inside;
    }
  }

  return inside;
}

function removeClosingPoint(ring) {
  if (ring.length < 2) {
    return ring;
  }

  const first = ring[0];
  const last = ring[ring.length - 1];

  if (first[0] === last[0] && first[1] === last[1]) {
    return ring.slice(0, -1);
  }

  return ring;
}

const overlapOutput = {
  version: "garda_division_display_overlaps_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  source: {
    boundary_source_id: "garda_divisions_30092025_itm",
    boundary_layer_url: gardaDivisionLayerUrl,
    boundary_cache: "data/raw/boundaries/garda-divisions-2025-dublin-bbox.geojson",
    source_item:
      "https://www.arcgis.com/home/item.html?id=647d12feb1444d63bb24f672ff6d9ffa"
  },
  caveats: [
    "This boundary layer uses Garda Operating Model 2025 divisions.",
    "CJQ06 currently exposes the older 28-division code set, including D.M.R. North Central, South Central, Eastern, Western, Northern, and Southern.",
    "Do not use these 2025 overlaps to apportion CJQ06 counts until a reviewed old-to-new Garda Division mapping is added."
  ],
  areas: overlapRows
};

fs.writeFileSync(
  overlapOutputPath,
  `${JSON.stringify(overlapOutput, null, 2)}\n`
);
updateGeographyCrosswalk(overlapRows, overlapOutput.generated_at);

console.log(
  `Built Garda Division overlaps for ${overlapRows.length} display areas from ${gardaDivisionsGeojson.features.length} candidate Garda divisions.`
);

async function fetchGardaDivisionsForDisplayExtent(areaCollection) {
  const bbox = featureCollectionBbox(areaCollection);
  const params = new URLSearchParams({
    where: "1=1",
    geometry: JSON.stringify({
      xmin: bbox.minLon,
      ymin: bbox.minLat,
      xmax: bbox.maxLon,
      ymax: bbox.maxLat,
      spatialReference: { wkid: 4326 }
    }),
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "FID,Division,Division_C,Pop_by_Div,Area_sq_km,Shape__Area",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
    resultRecordCount: "100"
  });
  const response = await fetch(`${gardaDivisionLayerUrl}/query?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Unable to fetch Garda Division boundaries: HTTP ${response.status}`);
  }

  const geojson = await response.json();

  return {
    type: "FeatureCollection",
    source: gardaDivisionLayerUrl,
    query_bbox: bbox,
    features: geojson.features ?? []
  };
}

function updateGeographyCrosswalk(rows, generatedAt) {
  const crosswalk = JSON.parse(fs.readFileSync(crosswalkPath, "utf8"));
  const rowByAreaId = new Map(rows.map((row) => [row.area_id, row]));

  crosswalk.generated_at = generatedAt;
  crosswalk.source_status =
    "garda_2025_boundary_overlap_computed_pending_cjq06_code_mapping";
  crosswalk.garda_boundary_overlap =
    "data/processed/garda-division-display-overlaps.json";
  crosswalk.caveats = [
    "Garda 2025 boundary overlap is computed for the current display areas.",
    "CJQ06 uses the older 28-division code set, so crime-rate apportionment is still blocked pending old-to-new Garda Division mapping.",
    "Current display areas are prototype postal-district approximations."
  ];
  crosswalk.rows = crosswalk.rows.map((row) => {
    const overlap = rowByAreaId.get(row.area_id);

    if (!overlap?.primary_garda_division_name_2025) {
      return row;
    }

    return {
      ...row,
      boundary_source_geography_id: overlap.primary_garda_division_code_2025,
      boundary_source_geography_name: overlap.primary_garda_division_name_2025,
      boundary_source_geography_version: "garda_divisions_30092025_itm",
      overlap_percent: overlap.primary_overlap_percent_of_display_area,
      population_weight: null,
      match_quality: "boundary_overlap_computed_code_system_mismatch",
      confidence: 0.46,
      status: "garda_2025_overlap_computed_pending_cjq06_code_mapping"
    };
  });

  fs.writeFileSync(crosswalkPath, `${JSON.stringify(crosswalk, null, 2)}\n`);
}
