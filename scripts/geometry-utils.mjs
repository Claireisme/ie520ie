export function featureCollectionBbox(collection) {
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

export function geometryTriangleMetrics(geometry) {
  const rings = outerRings(geometry);
  const projectedRings = rings.map((ring) => projectRing(ring));
  const triangles = projectedRings.flatMap((ring) => triangulatePolygon(ring));
  const areaM2 = projectedRings.reduce(
    (total, ring) => total + Math.abs(ringArea(ring)),
    0
  );

  return { projectedRings, triangles, areaM2 };
}

export function outerRings(geometry) {
  if (geometry.type === "Polygon") {
    return [geometry.coordinates[0]];
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.map((polygon) => polygon[0]);
  }

  return [];
}

export function projectRing(ring) {
  return removeClosingPoint(ring).map(([lon, lat]) => projectLonLat(lon, lat));
}

export function ringArea(points) {
  let area = 0;

  for (let index = 0; index < points.length; index += 1) {
    const [x1, y1] = points[index];
    const [x2, y2] = points[(index + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }

  return area / 2;
}

export function triangulatePolygon(points) {
  if (points.length < 3) {
    return [];
  }

  const orientation = Math.sign(ringArea(points)) || 1;
  const remaining = points.map((point) => ({ point }));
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

export function clipPolygon(subjectPolygon, clipPolygonPoints) {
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

function projectLonLat(lon, lat) {
  const originLat = 53.36;
  const metersPerDegreeLat = 111_320;
  const metersPerDegreeLon =
    111_320 * Math.cos((originLat * Math.PI) / 180);

  return [lon * metersPerDegreeLon, lat * metersPerDegreeLat];
}

function isConvexVertex(previous, current, next, orientation) {
  const vertexCross =
    (current[0] - previous[0]) * (next[1] - current[1]) -
    (current[1] - previous[1]) * (next[0] - current[0]);
  return orientation >= 0 ? vertexCross > 0 : vertexCross < 0;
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

function isInside(point, edgeStart, edgeEnd, orientation) {
  const edgeCross =
    (edgeEnd[0] - edgeStart[0]) * (point[1] - edgeStart[1]) -
    (edgeEnd[1] - edgeStart[1]) * (point[0] - edgeStart[0]);
  return orientation >= 0 ? edgeCross >= -0.000001 : edgeCross <= 0.000001;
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
