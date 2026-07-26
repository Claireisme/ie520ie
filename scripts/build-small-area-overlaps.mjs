import fs from "node:fs";

const smallAreaLayerUrl =
  "https://services-eu1.arcgis.com/BuS9rtTsYEV5C0xh/arcgis/rest/services/SMALL_AREA_2022_Genralised_20m_view/FeatureServer/0";
const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const populationIndexPath = new URL(
  "../data/processed/saps-small-area-population-index.json",
  import.meta.url
);
const rawGeojsonPath = new URL(
  "../data/raw/boundaries/small-area-2022-dublin-bbox.geojson",
  import.meta.url
);
const overlapOutputPath = new URL(
  "../data/processed/small-area-display-overlaps.json",
  import.meta.url
);
const denominatorsPath = new URL(
  "../data/processed/area-denominators.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");
const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));
const populationIndex = JSON.parse(fs.readFileSync(populationIndexPath, "utf8"));
const populationByGeogid = new Map(
  populationIndex.small_areas.map((smallArea) => [
    normalizeSmallAreaId(smallArea.geogid),
    smallArea
  ])
);

fs.mkdirSync(new URL("../data/raw/boundaries/", import.meta.url), {
  recursive: true
});

if (shouldRefresh || !fs.existsSync(rawGeojsonPath)) {
  const geojson = await fetchSmallAreasForDisplayExtent(areas);
  fs.writeFileSync(rawGeojsonPath, `${JSON.stringify(geojson, null, 2)}\n`);
}

const smallAreaGeojson = JSON.parse(fs.readFileSync(rawGeojsonPath, "utf8"));
const overlapRows = [];
const denominatorRows = [];

for (const area of areas.features) {
  const displayMetrics = geometryTriangleMetrics(area.geometry);
  const displayAreaM2 = displayMetrics.areaM2;
  const overlaps = [];

  for (const smallArea of smallAreaGeojson.features) {
    const rings = outerRings(smallArea.geometry);
    let intersectionAreaM2 = 0;
    let smallAreaProjectedAreaM2 = 0;

    for (const ring of rings) {
      const projectedRing = projectRing(ring);
      smallAreaProjectedAreaM2 += Math.abs(ringArea(projectedRing));

      for (const displayTriangle of displayMetrics.triangles) {
        const clipped = clipPolygon(projectedRing, displayTriangle);
        if (clipped.length >= 3) {
          intersectionAreaM2 += Math.abs(ringArea(clipped));
        }
      }
    }

    if (intersectionAreaM2 <= 0 && ringCenterIsInsideAnyDisplayRing(smallArea.geometry, displayMetrics)) {
      intersectionAreaM2 = smallAreaProjectedAreaM2;
    }

    if (intersectionAreaM2 <= 0 && ringVertexIsInsideAnyDisplayRing(smallArea.geometry, displayMetrics)) {
      intersectionAreaM2 = smallAreaProjectedAreaM2 * 0.5;
    }

    if (intersectionAreaM2 <= 0 || smallAreaProjectedAreaM2 <= 0) {
      continue;
    }

    const smallAreaId = normalizeSmallAreaId(
      smallArea.properties.SA_PUB2022 ?? smallArea.properties.SA_GEOGID_2022
    );
    const populationRecord = populationByGeogid.get(smallAreaId);
    const overlapShareOfSmallArea = Math.min(
      1,
      intersectionAreaM2 / smallAreaProjectedAreaM2
    );
    const apportionedPopulation = populationRecord
      ? populationRecord.resident_population * overlapShareOfSmallArea
      : 0;

    overlaps.push({
      small_area_id: smallAreaId,
      county: smallArea.properties.COUNTY_ENGLISH,
      overlap_area_m2: Number(intersectionAreaM2.toFixed(2)),
      small_area_area_m2: Number(smallAreaProjectedAreaM2.toFixed(2)),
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

  overlapRows.push({
    area_id: area.properties.id,
    area_name: area.properties.name,
    display_geography: area.properties.type,
    display_area_m2: Number(displayAreaM2.toFixed(2)),
    covered_small_area_intersection_m2: Number(coveredAreaM2.toFixed(2)),
    coverage_percent_of_display_area: Number(
      ((coveredAreaM2 / displayAreaM2) * 100).toFixed(2)
    ),
    resident_population: Math.round(residentPopulation),
    small_area_count: overlaps.length,
    overlap_method: "small_area_polygon_intersection_generalised_20m",
    status:
      overlaps.length > 0
        ? "computed_from_saps_and_small_area_overlap"
        : "no_small_area_overlap_found",
    overlaps: overlaps
      .sort((a, b) => b.apportioned_population - a.apportioned_population)
      .slice(0, 40)
  });

  denominatorRows.push({
    area_id: area.properties.id,
    resident_population: Math.round(residentPopulation),
    area_km2: Number((displayAreaM2 / 1_000_000).toFixed(3)),
    small_area_count: overlaps.length
  });
}

const overlapOutput = {
  version: "small_area_display_overlaps_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  source: {
    boundary_source_id: "tailte_cso_small_area_2022_generalised_20m",
    boundary_layer_url: smallAreaLayerUrl,
    boundary_cache: "data/raw/boundaries/small-area-2022-dublin-bbox.geojson",
    population_index: "data/processed/saps-small-area-population-index.json"
  },
  caveats: [
    "Current app display polygons are prototype postal-district approximations, not official An Post boundaries.",
    "Small Area boundaries are the 20m generalised 2022 geometry; production should review precision against official display geography.",
    "Population is apportioned by intersected Small Area area share."
  ],
  areas: overlapRows
};

fs.writeFileSync(
  overlapOutputPath,
  `${JSON.stringify(overlapOutput, null, 2)}\n`
);
updateAreaDenominators(denominatorRows, overlapOutput.generated_at);

console.log(
  `Built Small Area overlaps for ${overlapRows.length} display areas from ${smallAreaGeojson.features.length} candidate Small Areas.`
);

async function fetchSmallAreasForDisplayExtent(areaCollection) {
  const bbox = featureCollectionBbox(areaCollection);
  const allFeatures = [];
  let offset = 0;
  const pageSize = 2000;

  while (true) {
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
      outFields: "OBJECTID,SA_PUB2022,SA_GEOGID_2022,COUNTY_ENGLISH,Shape__Area",
      returnGeometry: "true",
      outSR: "4326",
      f: "geojson",
      resultOffset: String(offset),
      resultRecordCount: String(pageSize)
    });
    const response = await fetch(`${smallAreaLayerUrl}/query?${params.toString()}`);

    if (!response.ok) {
      throw new Error(`Unable to fetch Small Area boundaries: HTTP ${response.status}`);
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
    query_bbox: bbox,
    features: allFeatures
  };
}

function updateAreaDenominators(rows, generatedAt) {
  const denominators = JSON.parse(fs.readFileSync(denominatorsPath, "utf8"));
  const rowByAreaId = new Map(rows.map((row) => [row.area_id, row]));

  denominators.generated_at = generatedAt;
  denominators.source_status = "population_denominators_computed_from_small_area_overlap";
  denominators.small_area_overlap = "data/processed/small-area-display-overlaps.json";
  denominators.areas = denominators.areas.map((area) => {
    const row = rowByAreaId.get(area.area_id);

    if (!row || row.resident_population <= 0) {
      return area;
    }

    return {
      ...area,
      resident_population: row.resident_population,
      area_km2: row.area_km2,
      denominator_status:
        "computed_from_saps_small_area_population_and_boundary_overlap",
      source_ids: [
        ...new Set([
          ...area.source_ids,
          "tailte_cso_small_area_2022_generalised_20m"
        ])
      ],
      confidence: 0.58,
      caveats: [
        "Population is apportioned from CSO SAPS 2022 Small Areas by boundary overlap.",
        "Current app display polygons are prototype approximations and need official postal-boundary review before production scoring."
      ],
      supporting_status: {
        population_index: "data/processed/saps-small-area-population-index.json",
        small_area_overlap: "data/processed/small-area-display-overlaps.json",
        small_area_count: row.small_area_count
      }
    };
  });

  fs.writeFileSync(denominatorsPath, `${JSON.stringify(denominators, null, 2)}\n`);
}

function featureCollectionBbox(collection) {
  const coordinates = collection.features.flatMap((feature) =>
    outerRings(feature.geometry).flatMap((ring) =>
      ring.map(([lon, lat]) => ({ lon, lat }))
    )
  );

  return {
    minLon: Math.min(...coordinates.map((coordinate) => coordinate.lon)),
    minLat: Math.min(...coordinates.map((coordinate) => coordinate.lat)),
    maxLon: Math.max(...coordinates.map((coordinate) => coordinate.lon)),
    maxLat: Math.max(...coordinates.map((coordinate) => coordinate.lat))
  };
}

function geometryTriangleMetrics(geometry) {
  const projectedRings = outerRings(geometry).map((ring) => projectRing(ring));
  const triangles = projectedRings.flatMap((ring) => triangulatePolygon(ring));
  const areaM2 = projectedRings.reduce(
    (total, ring) => total + Math.abs(ringArea(ring)),
    0
  );

  return { projectedRings, triangles, areaM2 };
}

function ringCenterIsInsideAnyDisplayRing(sourceGeometry, displayMetrics) {
  return outerRings(sourceGeometry).some((ring) => {
    const center = projectedRingCenter(projectRing(ring));
    return displayMetrics.projectedRings.some((displayRing) =>
      pointInProjectedRing(center, displayRing)
    );
  });
}

function ringVertexIsInsideAnyDisplayRing(sourceGeometry, displayMetrics) {
  return outerRings(sourceGeometry).some((ring) =>
    projectRing(ring).some((point) =>
      displayMetrics.projectedRings.some((displayRing) =>
        pointInProjectedRing(point, displayRing)
      )
    )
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

function outerRings(geometry) {
  if (geometry.type === "Polygon") {
    return [geometry.coordinates[0]];
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.map((polygon) => polygon[0]);
  }

  return [];
}

function normalizeSmallAreaId(value) {
  return String(value ?? "").replace(/^A/, "");
}

function projectRing(ring) {
  return removeClosingPoint(ring).map(([lon, lat]) => projectLonLat(lon, lat));
}

function projectLonLat(lon, lat) {
  const originLat = 53.36;
  const metersPerDegreeLat = 111_320;
  const metersPerDegreeLon =
    111_320 * Math.cos((originLat * Math.PI) / 180);

  return [lon * metersPerDegreeLon, lat * metersPerDegreeLat];
}

function ringArea(points) {
  let area = 0;

  for (let index = 0; index < points.length; index += 1) {
    const [x1, y1] = points[index];
    const [x2, y2] = points[(index + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }

  return area / 2;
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

function triangulatePolygon(points) {
  if (points.length < 3) {
    return [];
  }

  const orientation = Math.sign(ringArea(points)) || 1;
  const remaining = points.map((point, index) => ({ point, index }));
  const triangles = [];
  let guard = 0;

  while (remaining.length > 3 && guard < points.length * points.length) {
    let earFound = false;

    for (let index = 0; index < remaining.length; index += 1) {
      const previous = remaining[(index - 1 + remaining.length) % remaining.length];
      const current = remaining[index];
      const next = remaining[(index + 1) % remaining.length];

      if (!isConvexVertex(previous.point, current.point, next.point, orientation)) {
        continue;
      }

      const triangle = [previous.point, current.point, next.point];
      const containsOtherPoint = remaining.some((candidate, candidateIndex) => {
        if (
          candidateIndex === index ||
          candidateIndex === (index - 1 + remaining.length) % remaining.length ||
          candidateIndex === (index + 1) % remaining.length
        ) {
          return false;
        }

        return pointInTriangle(candidate.point, triangle);
      });

      if (containsOtherPoint) {
        continue;
      }

      triangles.push(triangle);
      remaining.splice(index, 1);
      earFound = true;
      break;
    }

    if (!earFound) {
      return [points];
    }

    guard += 1;
  }

  if (remaining.length === 3) {
    triangles.push(remaining.map((entry) => entry.point));
  }

  return triangles;
}

function isConvexVertex(previous, current, next, orientation) {
  const cross =
    (current[0] - previous[0]) * (next[1] - current[1]) -
    (current[1] - previous[1]) * (next[0] - current[0]);
  return orientation >= 0 ? cross > 0 : cross < 0;
}

function pointInTriangle(point, triangle) {
  const [a, b, c] = triangle;
  const area =
    Math.abs(cross(point, a, b)) +
    Math.abs(cross(point, b, c)) +
    Math.abs(cross(point, c, a));
  const triangleArea = Math.abs(cross(a, b, c));

  return Math.abs(area - triangleArea) < 0.01;
}

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function clipPolygon(subjectPolygon, clipPolygonPoints) {
  let output = [...subjectPolygon];
  const clipOrientation = Math.sign(ringArea(clipPolygonPoints)) || 1;

  for (let index = 0; index < clipPolygonPoints.length; index += 1) {
    const clipStart = clipPolygonPoints[index];
    const clipEnd = clipPolygonPoints[(index + 1) % clipPolygonPoints.length];
    const input = output;
    output = [];

    if (input.length === 0) {
      break;
    }

    let previousPoint = input[input.length - 1];

    for (const currentPoint of input) {
      const currentInside = isInside(
        currentPoint,
        clipStart,
        clipEnd,
        clipOrientation
      );
      const previousInside = isInside(
        previousPoint,
        clipStart,
        clipEnd,
        clipOrientation
      );

      if (currentInside) {
        if (!previousInside) {
          output.push(lineIntersection(previousPoint, currentPoint, clipStart, clipEnd));
        }
        output.push(currentPoint);
      } else if (previousInside) {
        output.push(lineIntersection(previousPoint, currentPoint, clipStart, clipEnd));
      }

      previousPoint = currentPoint;
    }
  }

  return output.filter(Boolean);
}

function isInside(point, edgeStart, edgeEnd, orientation) {
  const cross =
    (edgeEnd[0] - edgeStart[0]) * (point[1] - edgeStart[1]) -
    (edgeEnd[1] - edgeStart[1]) * (point[0] - edgeStart[0]);
  return orientation >= 0 ? cross >= -0.000001 : cross <= 0.000001;
}

function lineIntersection(lineStart, lineEnd, edgeStart, edgeEnd) {
  const x1 = lineStart[0];
  const y1 = lineStart[1];
  const x2 = lineEnd[0];
  const y2 = lineEnd[1];
  const x3 = edgeStart[0];
  const y3 = edgeStart[1];
  const x4 = edgeEnd[0];
  const y4 = edgeEnd[1];
  const denominator = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);

  if (Math.abs(denominator) < 0.000001) {
    return lineEnd;
  }

  const px =
    ((x1 * y2 - y1 * x2) * (x3 - x4) -
      (x1 - x2) * (x3 * y4 - y3 * x4)) /
    denominator;
  const py =
    ((x1 * y2 - y1 * x2) * (y3 - y4) -
      (y1 - y2) * (x3 * y4 - y3 * x4)) /
    denominator;

  return [px, py];
}
