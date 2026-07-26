import type { Geometry, Position } from "geojson";

export function pointInPolygon(
  point: { lat: number; lon: number },
  rings: Position[][]
): boolean {
  if (rings.length === 0) {
    return false;
  }

  const [outerRing, ...holes] = rings;

  if (!pointInRing(point, outerRing)) {
    return false;
  }

  return holes.every((hole) => !pointInRing(point, hole));
}

export function pointInGeometry(
  point: { lat: number; lon: number },
  geometry: Geometry
): boolean {
  if (geometry.type === "Polygon") {
    return pointInPolygon(point, geometry.coordinates);
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some((polygon) => pointInPolygon(point, polygon));
  }

  return false;
}

function pointInRing(point: { lat: number; lon: number }, ring: Position[]) {
  let inside = false;

  for (let current = 0, previous = ring.length - 1; current < ring.length; previous = current++) {
    const currentLon = ring[current][0];
    const currentLat = ring[current][1];
    const previousLon = ring[previous][0];
    const previousLat = ring[previous][1];

    const crossesLatitude =
      currentLat > point.lat !== previousLat > point.lat;
    const intersectionLon =
      ((previousLon - currentLon) * (point.lat - currentLat)) /
        (previousLat - currentLat) +
      currentLon;

    if (crossesLatitude && point.lon < intersectionLon) {
      inside = !inside;
    }
  }

  return inside;
}
