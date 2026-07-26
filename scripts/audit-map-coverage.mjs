import fs from "node:fs";

import {
  clipPolygon,
  featureCollectionBbox,
  geometryTriangleMetrics,
  outerRings,
  projectRing,
  ringArea
} from "./geometry-utils.mjs";

const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const smallAreaOverlapsPath = new URL(
  "../data/processed/small-area-display-overlaps.json",
  import.meta.url
);
const gardaOverlapsPath = new URL(
  "../data/processed/garda-division-display-overlaps.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/map-coverage-qa.json",
  import.meta.url
);

const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));
const smallAreaOverlaps = JSON.parse(
  fs.readFileSync(smallAreaOverlapsPath, "utf8")
);
const gardaOverlaps = JSON.parse(fs.readFileSync(gardaOverlapsPath, "utf8"));

const smallAreaOverlapById = new Map(
  smallAreaOverlaps.areas.map((area) => [area.area_id, area])
);
const gardaOverlapById = new Map(
  gardaOverlaps.areas.map((area) => [area.area_id, area])
);

const featureMetrics = areas.features.map((feature) => {
  const metrics = geometryTriangleMetrics(feature.geometry);
  const smallAreaOverlap = smallAreaOverlapById.get(feature.properties.id);
  const gardaOverlap = gardaOverlapById.get(feature.properties.id);

  return {
    feature,
    projectedRings: metrics.projectedRings,
    triangles: metrics.triangles,
    area_m2: metrics.areaM2,
    area_id: feature.properties.id,
    area_name: feature.properties.name,
    display_geography: feature.properties.type,
    small_area_coverage_percent:
      smallAreaOverlap?.coverage_percent_of_display_area ?? null,
    garda_coverage_percent: gardaOverlap?.coverage_percent_of_display_area ?? null
  };
});

const lowCoverageAreas = featureMetrics
  .map((area) => ({
    area_id: area.area_id,
    area_name: area.area_name,
    display_geography: area.display_geography,
    small_area_coverage_percent: area.small_area_coverage_percent,
    garda_coverage_percent: area.garda_coverage_percent,
    severity:
      area.small_area_coverage_percent < 60 || area.garda_coverage_percent < 60
        ? "high"
        : area.small_area_coverage_percent < 80 || area.garda_coverage_percent < 80
          ? "medium"
          : "ok"
  }))
  .filter((area) => area.severity !== "ok")
  .sort(compareSeverityThenCoverage);

const overlappingPairs = [];

for (let leftIndex = 0; leftIndex < featureMetrics.length; leftIndex += 1) {
  for (
    let rightIndex = leftIndex + 1;
    rightIndex < featureMetrics.length;
    rightIndex += 1
  ) {
    const left = featureMetrics[leftIndex];
    const right = featureMetrics[rightIndex];
    const overlapAreaM2 = polygonOverlapArea(left, right);

    if (overlapAreaM2 < 5_000) {
      continue;
    }

    const smallerAreaM2 = Math.min(left.area_m2, right.area_m2);
    const overlapPercentOfSmaller = (overlapAreaM2 / smallerAreaM2) * 100;
    const sameDisplayGeography = left.display_geography === right.display_geography;

    if (overlapPercentOfSmaller < 0.5) {
      continue;
    }

    overlappingPairs.push({
      left_area_id: left.area_id,
      left_area_name: left.area_name,
      left_display_geography: left.display_geography,
      right_area_id: right.area_id,
      right_area_name: right.area_name,
      right_display_geography: right.display_geography,
      overlap_area_m2: Number(overlapAreaM2.toFixed(2)),
      overlap_percent_of_smaller_area: Number(overlapPercentOfSmaller.toFixed(2)),
      expected_layer_overlap: !sameDisplayGeography,
      severity: !sameDisplayGeography
        ? "layer_note"
        : overlapPercentOfSmaller >= 10
          ? "high"
          : "medium"
    });
  }
}

overlappingPairs.sort(
  (left, right) =>
    right.overlap_percent_of_smaller_area - left.overlap_percent_of_smaller_area
);

const internalGapHints = findInternalGapHints(areas, 90);
const summary = {
  area_count: areas.features.length,
  low_coverage_area_count: lowCoverageAreas.length,
  overlapping_pair_count: overlappingPairs.length,
  internal_gap_hint_count: internalGapHints.length,
  high_priority_issue_count:
    lowCoverageAreas.filter((area) => area.severity === "high").length +
    overlappingPairs.filter((pair) => pair.severity === "high").length,
  expected_layer_overlap_count: overlappingPairs.filter(
    (pair) => pair.severity === "layer_note"
  ).length,
  status:
    lowCoverageAreas.some((area) => area.severity === "high") ||
    overlappingPairs.some((pair) => pair.severity === "high")
      ? "needs_boundary_review"
      : internalGapHints.length > 0 || lowCoverageAreas.length > 0
        ? "review_recommended"
        : "passed"
};

const output = {
  version: "map_coverage_qa_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  qa_scope: "prototype display-area geometry",
  thresholds: {
    low_coverage_high_percent: 60,
    low_coverage_medium_percent: 80,
    overlap_min_area_m2: 5_000,
    overlap_min_percent_of_smaller_area: 0.5,
    internal_gap_grid_size: 90
  },
  summary,
  low_coverage_areas: lowCoverageAreas,
  overlapping_pairs: overlappingPairs,
  internal_gap_hints: internalGapHints,
  caveats: [
    "This QA report checks prototype display polygons, not official postal or Eircode boundaries.",
    "Internal gap hints are grid-based and should be reviewed visually before editing boundaries.",
    "Eircode routing-key polygons intentionally can overlap broader postal-district approximations until official geometry is sourced."
  ]
};

fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);

console.log(
  `Audited ${summary.area_count} areas: ${summary.low_coverage_area_count} low-coverage areas, ${summary.overlapping_pair_count} overlapping pairs, ${summary.internal_gap_hint_count} internal gap hints.`
);

if (summary.high_priority_issue_count > 0) {
  console.log(
    `Coverage QA status: ${summary.status} (${summary.high_priority_issue_count} high-priority issues).`
  );
} else {
  console.log(`Coverage QA status: ${summary.status}.`);
}

function polygonOverlapArea(left, right) {
  let areaM2 = 0;

  for (const triangle of left.triangles) {
    for (const rightRing of right.projectedRings) {
      const clipped = clipPolygon(rightRing, triangle);
      if (clipped.length >= 3) {
        areaM2 += Math.abs(ringArea(clipped));
      }
    }
  }

  return areaM2;
}

function findInternalGapHints(collection, gridSize) {
  const bbox = featureCollectionBbox(collection);
  const lonStep = (bbox.maxLon - bbox.minLon) / gridSize;
  const latStep = (bbox.maxLat - bbox.minLat) / gridSize;
  const covered = [];

  for (let y = 0; y < gridSize; y += 1) {
    const row = [];
    for (let x = 0; x < gridSize; x += 1) {
      const lon = bbox.minLon + lonStep * (x + 0.5);
      const lat = bbox.minLat + latStep * (y + 0.5);
      row.push(
        collection.features.some((feature) =>
          outerRings(feature.geometry).some((ring) => pointInRing([lon, lat], ring))
        )
      );
    }
    covered.push(row);
  }

  const visited = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => false)
  );
  const hints = [];

  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      if (covered[y][x] || visited[y][x] || !isLikelyInternalGap(covered, x, y)) {
        continue;
      }

      const component = floodUncoveredComponent(covered, visited, x, y);

      if (component.cells.length < 2 || component.cells.length > 80) {
        continue;
      }

      const surroundingCoverage = component.cells.reduce(
        (total, cell) => total + coveredNeighborCount(covered, cell.x, cell.y, 3),
        0
      );
      const averageSurroundingCoverage =
        surroundingCoverage / Math.max(1, component.cells.length);

      if (averageSurroundingCoverage < 8) {
        continue;
      }

      hints.push({
        center_lon: Number(
          (bbox.minLon + lonStep * (component.minX + component.maxX + 1) * 0.5).toFixed(6)
        ),
        center_lat: Number(
          (bbox.minLat + latStep * (component.minY + component.maxY + 1) * 0.5).toFixed(6)
        ),
        bbox: [
          Number((bbox.minLon + lonStep * component.minX).toFixed(6)),
          Number((bbox.minLat + latStep * component.minY).toFixed(6)),
          Number((bbox.minLon + lonStep * (component.maxX + 1)).toFixed(6)),
          Number((bbox.minLat + latStep * (component.maxY + 1)).toFixed(6))
        ],
        grid_cell_count: component.cells.length,
        average_surrounding_coverage: Number(averageSurroundingCoverage.toFixed(2)),
        severity: component.cells.length >= 12 ? "medium" : "low"
      });
    }
  }

  return hints
    .sort((left, right) => right.grid_cell_count - left.grid_cell_count)
    .slice(0, 20);
}

function floodUncoveredComponent(covered, visited, startX, startY) {
  const queue = [{ x: startX, y: startY }];
  const cells = [];
  let minX = startX;
  let maxX = startX;
  let minY = startY;
  let maxY = startY;
  visited[startY][startX] = true;

  while (queue.length > 0) {
    const cell = queue.shift();
    cells.push(cell);
    minX = Math.min(minX, cell.x);
    maxX = Math.max(maxX, cell.x);
    minY = Math.min(minY, cell.y);
    maxY = Math.max(maxY, cell.y);

    for (const neighbor of fourNeighbors(cell.x, cell.y, covered.length)) {
      if (covered[neighbor.y][neighbor.x] || visited[neighbor.y][neighbor.x]) {
        continue;
      }

      visited[neighbor.y][neighbor.x] = true;
      queue.push(neighbor);
    }
  }

  return { cells, minX, maxX, minY, maxY };
}

function fourNeighbors(x, y, size) {
  return [
    { x: x - 1, y },
    { x: x + 1, y },
    { x, y: y - 1 },
    { x, y: y + 1 }
  ].filter((cell) => cell.x >= 0 && cell.y >= 0 && cell.x < size && cell.y < size);
}

function isLikelyInternalGap(covered, x, y) {
  return coveredNeighborCount(covered, x, y, 2) >= 5;
}

function coveredNeighborCount(covered, x, y, radius) {
  let count = 0;

  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx === 0 && dy === 0) {
        continue;
      }

      const nx = x + dx;
      const ny = y + dy;

      if (
        ny >= 0 &&
        nx >= 0 &&
        ny < covered.length &&
        nx < covered[ny].length &&
        covered[ny][nx]
      ) {
        count += 1;
      }
    }
  }

  return count;
}

function pointInRing(point, ring) {
  const [lon, lat] = point;
  let inside = false;

  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const [lon1, lat1] = ring[index];
    const [lon2, lat2] = ring[previous];
    const intersects =
      lat1 > lat !== lat2 > lat &&
      lon < ((lon2 - lon1) * (lat - lat1)) / (lat2 - lat1) + lon1;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

function compareSeverityThenCoverage(left, right) {
  const severityOrder = { high: 0, medium: 1, ok: 2 };
  const leftCoverage = Math.min(
    left.small_area_coverage_percent ?? 0,
    left.garda_coverage_percent ?? 0
  );
  const rightCoverage = Math.min(
    right.small_area_coverage_percent ?? 0,
    right.garda_coverage_percent ?? 0
  );

  return (
    severityOrder[left.severity] - severityOrder[right.severity] ||
    leftCoverage - rightCoverage
  );
}
