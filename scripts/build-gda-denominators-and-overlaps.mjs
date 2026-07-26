import fs from "node:fs";
import {
  clipPolygon,
  geometryTriangleMetrics,
  outerRings,
  projectRing,
  ringArea
} from "./geometry-utils.mjs";

const selectedBoundariesPath = new URL(
  "../data/processed/gda-display-boundaries.selected.geojson",
  import.meta.url
);
const fallbackBoundariesPath = new URL(
  "../data/processed/gda-fallback-display-boundaries.geojson",
  import.meta.url
);
const boundarySelectionPath = new URL(
  "../data/processed/gda-display-boundary-selection.json",
  import.meta.url
);
const populationIndexPath = new URL(
  "../data/processed/saps-small-area-population-index.json",
  import.meta.url
);
const smallAreaRawPath = new URL(
  "../data/raw/boundaries/small-area-2022-gda-bbox.geojson",
  import.meta.url
);
const gardaRawPath = new URL(
  "../data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson",
  import.meta.url
);
const gdaDisplayAreasPath = new URL(
  "../data/processed/gda-display-areas.wgs84.geojson",
  import.meta.url
);
const smallAreaOverlapPath = new URL(
  "../data/processed/gda-small-area-display-overlaps.json",
  import.meta.url
);
const gardaOverlapPath = new URL(
  "../data/processed/gda-garda-division-display-overlaps.json",
  import.meta.url
);
const denominatorsPath = new URL(
  "../data/processed/gda-area-denominators.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/gda-denominator-overlap-prep.json",
  import.meta.url
);

const selectedBoundaries = JSON.parse(
  fs.readFileSync(selectedBoundariesPath, "utf8")
);
const fallbackBoundaries = JSON.parse(
  fs.readFileSync(fallbackBoundariesPath, "utf8")
);
const boundarySelection = JSON.parse(fs.readFileSync(boundarySelectionPath, "utf8"));
const populationIndex = JSON.parse(fs.readFileSync(populationIndexPath, "utf8"));
const smallAreaGeojson = JSON.parse(fs.readFileSync(smallAreaRawPath, "utf8"));
const gardaGeojson = JSON.parse(fs.readFileSync(gardaRawPath, "utf8"));
const populationByGeogid = new Map(
  populationIndex.small_areas.map((smallArea) => [
    normalizeSmallAreaId(smallArea.geogid),
    smallArea
  ])
);

const displayAreas = buildDisplayAreas(
  selectedBoundaries,
  fallbackBoundaries,
  boundarySelection
);
const readyDisplayAreas = displayAreas.features.filter(
  (feature) => feature.geometry !== null
);
const fallbackDisplayAreas = readyDisplayAreas.filter(
  (feature) => feature.properties.status === "fallback_display_boundary_prepared"
);
const unresolvedFallbackAreas = displayAreas.features.filter(
  (feature) => feature.geometry === null
);

const smallAreaRows = readyDisplayAreas.map((area) =>
  buildSmallAreaOverlapRow(area, smallAreaGeojson.features)
);
const gardaRows = readyDisplayAreas.map((area) =>
  buildGardaOverlapRow(area, gardaGeojson.features)
);
const denominatorRows = [
  ...smallAreaRows.map((row) => ({
    area_id: row.area_id,
    area_name: row.area_name,
    resident_population: row.resident_population,
    area_km2: Number((row.display_area_m2 / 1_000_000).toFixed(3)),
    small_area_count: row.small_area_count,
    display_boundary_status: row.display_boundary_status,
    denominator_status:
      row.resident_population > 0 && row.coverage_percent_of_display_area >= 80
        ? "computed_from_saps_small_area_population_and_boundary_overlap"
        : "blocked_low_small_area_overlap_or_population",
    production_ready: false,
    source_ids: ["cso_urban_areas_2022_generalised_20m", "cso_saps_2022"],
    caveats: [
      "GDA denominator is prepared for expansion review and is not yet published to the public map.",
      "Population is apportioned from CSO SAPS 2022 Small Areas by overlap share.",
      "Urban Area display geometry is a town-level statistical boundary, not a street-level safety area."
    ]
  }))
];

for (const area of denominatorRows) {
  if (area.display_boundary_status === "fallback_display_boundary_prepared") {
    area.denominator_status = area.denominator_status.startsWith("computed_")
      ? "computed_from_saps_small_area_population_and_fallback_boundary_overlap"
      : area.denominator_status;
    area.source_ids = [
      "tailte_cso_small_area_2022_generalised_20m",
      "cso_saps_2022",
      "reviewed_dublin_postcode_or_eircode_fallback_proxy"
    ];
    area.caveats = [
      "Population denominator uses a postcode/routing-key fallback proxy and requires manual review before scoring publication.",
      ...area.caveats
    ];
  }
}

denominatorRows.push(
  ...unresolvedFallbackAreas.map((area) => ({
    area_id: area.properties.id,
    area_name: area.properties.name,
    resident_population: null,
    area_km2: null,
    small_area_count: 0,
    denominator_status: "blocked_pending_fallback_display_boundary",
    production_ready: false,
    source_ids: [],
    caveats: [area.properties.fallback_reason]
  }))
);

const generatedAt = new Date().toISOString();
const smallAreaOutput = {
  version: "gda_small_area_display_overlaps_v1",
  generated_at: generatedAt,
  production_ready: false,
  source: {
    display_boundaries: "data/processed/gda-display-areas.wgs84.geojson",
    fallback_display_boundaries:
      "data/processed/gda-fallback-display-boundaries.geojson",
    boundary_source_id: "tailte_cso_small_area_2022_generalised_20m",
    boundary_cache: "data/raw/boundaries/small-area-2022-gda-bbox.geojson",
    population_index: "data/processed/saps-small-area-population-index.json"
  },
  caveats: [
    "This is an expansion-prep output and is not used by the public map yet.",
    "GDA fallback candidates are computed with reviewed postcode/routing-key proxy boundaries and remain non-production."
  ],
  areas: smallAreaRows
};
const gardaOutput = {
  version: "gda_garda_division_display_overlaps_v1",
  generated_at: generatedAt,
  production_ready: false,
  source: {
    display_boundaries: "data/processed/gda-display-areas.wgs84.geojson",
    fallback_display_boundaries:
      "data/processed/gda-fallback-display-boundaries.geojson",
    boundary_source_id: "garda_divisions_30092025_itm",
    boundary_cache: "data/raw/boundaries/garda-divisions-2025-gda-bbox.geojson"
  },
  caveats: [
    "GDA Garda Division overlap uses Garda 2025 boundaries.",
    "CJQ06 still uses the older 28-division code set, so score impact remains blocked until the next signal/readiness step."
  ],
  areas: gardaRows
};
const denominatorOutput = {
  version: "gda_area_denominators_v1",
  generated_at: generatedAt,
  production_ready: false,
  source_status: "gda_population_denominators_prepared_not_map_published",
  areas: denominatorRows
};
const summary = {
  candidate_count: displayAreas.features.length,
  computed_area_count: readyDisplayAreas.length,
  fallback_computed_count: fallbackDisplayAreas.length,
  fallback_blocked_count: unresolvedFallbackAreas.length,
  small_area_source_feature_count: smallAreaGeojson.features.length,
  garda_division_source_feature_count: gardaGeojson.features.length,
  denominator_ready_count: denominatorRows.filter((row) =>
    row.denominator_status.startsWith("computed_")
  ).length,
  garda_overlap_ready_count: gardaRows.filter(
    (row) => row.status === "computed_from_garda_2025_boundary_overlap"
  ).length
};
const prepOutput = {
  version: "gda_denominator_overlap_prep_v1",
  generated_at: generatedAt,
  production_ready: false,
  expansion_step: {
    step: 4,
    total_steps: 6,
    status: "complete",
    next_step: "review_old_cjq06_to_garda_2025_mappings"
  },
  outputs: {
    display_areas_wgs84: "data/processed/gda-display-areas.wgs84.geojson",
    small_area_overlaps: "data/processed/gda-small-area-display-overlaps.json",
    garda_division_overlaps:
      "data/processed/gda-garda-division-display-overlaps.json",
    denominators: "data/processed/gda-area-denominators.json"
  },
  summary,
  active_mainline: "gda_data_admission_hardening",
  mainline_progress: {
    step: 3,
    total_steps: 5,
    status: "complete",
    next_step: "review_old_cjq06_to_garda_2025_mappings"
  },
  caveats: [
    "GDA denominator and overlap outputs are prepared for review only.",
    "Fallback candidates now have proxy denominator and overlap rows, but remain blocked from production until manual review and later publication gates.",
    "These outputs do not alter the current Dublin public map or `/api/v1` responses."
  ]
};

fs.writeFileSync(gdaDisplayAreasPath, `${JSON.stringify(displayAreas, null, 2)}\n`);
fs.writeFileSync(smallAreaOverlapPath, `${JSON.stringify(smallAreaOutput, null, 2)}\n`);
fs.writeFileSync(gardaOverlapPath, `${JSON.stringify(gardaOutput, null, 2)}\n`);
fs.writeFileSync(denominatorsPath, `${JSON.stringify(denominatorOutput, null, 2)}\n`);
fs.writeFileSync(outputPath, `${JSON.stringify(prepOutput, null, 2)}\n`);

console.log(
  `Built GDA overlaps for ${summary.computed_area_count} display areas, including ${summary.fallback_computed_count} fallback proxy areas.`
);
console.log(
  `${summary.denominator_ready_count} denominators and ${summary.garda_overlap_ready_count} Garda overlap rows are review-ready.`
);

function buildDisplayAreas(boundaries, fallbackBoundaryCollection, selection) {
  const featuresByCandidateId = new Map();
  const fallbackFeatureByCandidateId = new Map(
    fallbackBoundaryCollection.features.map((feature) => [
      feature.properties.id,
      feature
    ])
  );

  for (const feature of boundaries.features) {
    const candidateId = feature.properties.gda_candidate_id;
    const current = featuresByCandidateId.get(candidateId) ?? [];
    current.push(transformItmFeatureToWgs84(feature));
    featuresByCandidateId.set(candidateId, current);
  }

  const features = selection.candidate_selections.map((candidate) => {
    const matchedFeatures = featuresByCandidateId.get(candidate.candidate_id) ?? [];
    const fallbackFeature = fallbackFeatureByCandidateId.get(candidate.candidate_id);

    if (matchedFeatures.length === 0) {
      if (fallbackFeature) {
        return {
          type: "Feature",
          properties: {
            id: candidate.candidate_id,
            name: fallbackFeature.properties.name,
            type: "gda_fallback_display_boundary",
            status: "fallback_display_boundary_prepared",
            production_ready: false,
            fallback_method: fallbackFeature.properties.fallback_method,
            fallback_reason: candidate.fallback_reason,
            source_component_area_ids:
              fallbackFeature.properties.source_component_area_ids,
            source_component_names: fallbackFeature.properties.source_component_names,
            source_boundary_ids: fallbackFeature.properties.source_boundary_ids,
            source_county: candidate.source_county,
            display_boundary_source_id:
              "reviewed_dublin_postcode_or_eircode_fallback_proxy",
            map_publication_status:
              "prepared_for_denominator_overlap_not_map_published"
          },
          geometry: fallbackFeature.geometry
        };
      }

      return {
        type: "Feature",
        properties: {
          id: candidate.candidate_id,
          name: candidate.candidate_id.replace(/^gda-/, "").replace(/-/g, " "),
          type: "gda_display_candidate",
          status: "needs_fallback_boundary",
          production_ready: false,
          fallback_reason: candidate.fallback_reason,
          source_feature_count: 0
        },
        geometry: null
      };
    }

    const first = matchedFeatures[0];
    const names = matchedFeatures.map((feature) => feature.properties.URBAN_AREA_NAME);

    return {
      type: "Feature",
      properties: {
        id: candidate.candidate_id,
        name: names.join(" / "),
        type: "gda_urban_area_candidate",
        status: candidate.status,
        production_ready: false,
        source_feature_count: matchedFeatures.length,
        source_urban_area_names: names,
        source_county: candidate.source_county,
        display_boundary_source_id: "cso_urban_areas_2022_generalised_20m"
      },
      geometry:
        matchedFeatures.length === 1
          ? first.geometry
          : {
              type: "MultiPolygon",
              coordinates: matchedFeatures.flatMap((feature) =>
                feature.geometry.type === "Polygon"
                  ? [feature.geometry.coordinates]
                  : feature.geometry.coordinates
              )
            }
    };
  });

  return {
    type: "FeatureCollection",
    name: "gda_display_areas_wgs84_not_map_published",
    generated_at: new Date().toISOString(),
    production_ready: false,
    features
  };
}

function buildSmallAreaOverlapRow(area, smallAreas) {
  const displayMetrics = geometryTriangleMetrics(area.geometry);
  const displayAreaM2 = displayMetrics.areaM2;
  const overlaps = [];

  for (const smallArea of smallAreas) {
    const sourceMetrics = sourceIntersectionMetrics(
      smallArea.geometry,
      displayMetrics,
      displayAreaM2
    );

    if (sourceMetrics.intersectionAreaM2 <= 0 || sourceMetrics.sourceAreaM2 <= 0) {
      continue;
    }

    const smallAreaId = normalizeSmallAreaId(
      smallArea.properties.SA_PUB2022 ?? smallArea.properties.SA_GEOGID_2022
    );
    const populationRecord = populationByGeogid.get(smallAreaId);
    const overlapShareOfSmallArea = Math.min(
      1,
      sourceMetrics.intersectionAreaM2 / sourceMetrics.sourceAreaM2
    );
    const apportionedPopulation = populationRecord
      ? populationRecord.resident_population * overlapShareOfSmallArea
      : 0;

    overlaps.push({
      small_area_id: smallAreaId,
      county: smallArea.properties.COUNTY_ENGLISH,
      overlap_area_m2: Number(sourceMetrics.intersectionAreaM2.toFixed(2)),
      small_area_area_m2: Number(sourceMetrics.sourceAreaM2.toFixed(2)),
      overlap_percent_of_small_area: Number(
        (overlapShareOfSmallArea * 100).toFixed(2)
      ),
      source_population: populationRecord?.resident_population ?? null,
      apportioned_population: Number(apportionedPopulation.toFixed(2))
    });
  }

  const residentPopulation = overlaps.reduce(
    (total, overlap) => total + overlap.apportioned_population,
    0
  );
  const coveredAreaM2 = overlaps.reduce(
    (total, overlap) => total + overlap.overlap_area_m2,
    0
  );

  return {
    area_id: area.properties.id,
    area_name: area.properties.name,
    display_geography: area.properties.type,
    display_boundary_status: area.properties.status,
    display_area_m2: Number(displayAreaM2.toFixed(2)),
    covered_small_area_intersection_m2: Number(coveredAreaM2.toFixed(2)),
    coverage_percent_of_display_area: Number(
      ((coveredAreaM2 / displayAreaM2) * 100).toFixed(2)
    ),
    resident_population: Math.round(residentPopulation),
    small_area_count: overlaps.length,
    overlap_method: "gda_small_area_polygon_intersection_generalised_20m",
    status:
      overlaps.length > 0
        ? "computed_from_saps_and_small_area_overlap"
        : "no_small_area_overlap_found",
    production_ready: false,
    overlaps: overlaps
      .sort((a, b) => b.apportioned_population - a.apportioned_population)
      .slice(0, 40)
  };
}

function buildGardaOverlapRow(area, divisions) {
  const displayMetrics = geometryTriangleMetrics(area.geometry);
  const displayAreaM2 = displayMetrics.areaM2;
  const divisionOverlaps = [];

  for (const division of divisions) {
    const sourceMetrics = sourceIntersectionMetrics(
      division.geometry,
      displayMetrics,
      displayAreaM2
    );

    if (sourceMetrics.intersectionAreaM2 <= 0 || sourceMetrics.sourceAreaM2 <= 0) {
      continue;
    }

    divisionOverlaps.push({
      garda_division_code_2025: String(division.properties.Division_C ?? ""),
      garda_division_name_2025: division.properties.Division,
      garda_division_population_2025: division.properties.Pop_by_Div ?? null,
      garda_division_area_km2_2025: division.properties.Area_sq_km ?? null,
      overlap_area_m2: Number(sourceMetrics.intersectionAreaM2.toFixed(2)),
      overlap_percent_of_display_area: Number(
        ((sourceMetrics.intersectionAreaM2 / displayAreaM2) * 100).toFixed(2)
      ),
      overlap_percent_of_garda_division: Number(
        ((sourceMetrics.intersectionAreaM2 / sourceMetrics.sourceAreaM2) * 100).toFixed(4)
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

  return {
    area_id: area.properties.id,
    area_name: area.properties.name,
    display_geography: area.properties.type,
    display_boundary_status: area.properties.status,
    display_area_m2: Number(displayAreaM2.toFixed(2)),
    covered_garda_intersection_m2: Number(coveredAreaM2.toFixed(2)),
    coverage_percent_of_display_area: Number(
      ((coveredAreaM2 / displayAreaM2) * 100).toFixed(2)
    ),
    primary_garda_division_code_2025: primary?.garda_division_code_2025 ?? null,
    primary_garda_division_name_2025: primary?.garda_division_name_2025 ?? null,
    primary_overlap_percent_of_display_area:
      primary?.overlap_percent_of_display_area ?? null,
    overlap_method: "gda_garda_division_polygon_intersection_2025",
    source_geography_status: "garda_2025_operating_model_not_cjq06_code_system",
    status:
      sortedOverlaps.length > 0
        ? "computed_from_garda_2025_boundary_overlap"
        : "no_garda_division_overlap_found",
    production_ready: false,
    overlaps: sortedOverlaps
  };
}

function sourceIntersectionMetrics(sourceGeometry, displayMetrics, displayAreaM2) {
  let intersectionAreaM2 = 0;
  let sourceAreaM2 = 0;

  for (const ring of outerRings(sourceGeometry)) {
    const projectedRing = projectRing(ring);
    sourceAreaM2 += Math.abs(ringArea(projectedRing));

    for (const displayTriangle of displayMetrics.triangles) {
      const clipped = clipPolygon(projectedRing, displayTriangle);
      if (clipped.length >= 3) {
        intersectionAreaM2 += Math.abs(ringArea(clipped));
      }
    }
  }

  if (
    intersectionAreaM2 <= 0 &&
    sourceRingCenterIsInsideAnyDisplayRing(sourceGeometry, displayMetrics)
  ) {
    intersectionAreaM2 = sourceAreaM2;
  }

  if (
    intersectionAreaM2 <= 0 &&
    displayRingCenterIsInsideAnySourceRing(displayMetrics.projectedRings, sourceGeometry)
  ) {
    intersectionAreaM2 = displayAreaM2;
  }

  if (
    intersectionAreaM2 <= 0 &&
    sourceRingVertexIsInsideAnyDisplayRing(sourceGeometry, displayMetrics)
  ) {
    intersectionAreaM2 = sourceAreaM2 * 0.5;
  }

  return { intersectionAreaM2, sourceAreaM2 };
}

function sourceRingCenterIsInsideAnyDisplayRing(sourceGeometry, displayMetrics) {
  return outerRings(sourceGeometry).some((ring) => {
    const center = projectedRingCenter(projectRing(ring));
    return displayMetrics.projectedRings.some((displayRing) =>
      pointInProjectedRing(center, displayRing)
    );
  });
}

function displayRingCenterIsInsideAnySourceRing(displayRings, sourceGeometry) {
  const sourceRings = outerRings(sourceGeometry).map(projectRing);
  return displayRings.some((displayRing) => {
    const center = projectedRingCenter(displayRing);
    return sourceRings.some((sourceRing) => pointInProjectedRing(center, sourceRing));
  });
}

function sourceRingVertexIsInsideAnyDisplayRing(sourceGeometry, displayMetrics) {
  return outerRings(sourceGeometry).some((ring) =>
    projectRing(ring).some((point) =>
      displayMetrics.projectedRings.some((displayRing) =>
        pointInProjectedRing(point, displayRing)
      )
    )
  );
}

function projectedRingCenter(ring) {
  const total = ring.reduce(
    (sum, point) => ({
      x: sum.x + point[0],
      y: sum.y + point[1]
    }),
    { x: 0, y: 0 }
  );

  return [total.x / ring.length, total.y / ring.length];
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

function transformItmFeatureToWgs84(feature) {
  return {
    ...feature,
    properties: {
      ...feature.properties,
      geometry_crs: "EPSG:4326 WGS84",
      source_geometry_crs: "EPSG:2157 Irish Transverse Mercator"
    },
    geometry: transformItmGeometryToWgs84(feature.geometry)
  };
}

function transformItmGeometryToWgs84(geometry) {
  if (geometry.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: geometry.coordinates.map(transformRingItmToWgs84)
    };
  }

  return {
    type: "MultiPolygon",
    coordinates: geometry.coordinates.map((polygon) =>
      polygon.map(transformRingItmToWgs84)
    )
  };
}

function transformRingItmToWgs84(ring) {
  return ring.map(([easting, northing]) => itmToWgs84(easting, northing));
}

function normalizeSmallAreaId(value) {
  return String(value ?? "").replace(/^A/, "");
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
