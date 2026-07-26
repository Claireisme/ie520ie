import type { Geometry, Position } from "geojson";

export type BBox = {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
};

export function parseBBox(value: string | null): BBox | null {
  if (!value) {
    return null;
  }

  const parts = value.split(",").map(Number);

  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
    return null;
  }

  const [minLon, minLat, maxLon, maxLat] = parts;

  if (
    minLon < -180 ||
    maxLon > 180 ||
    minLat < -90 ||
    maxLat > 90 ||
    minLon >= maxLon ||
    minLat >= maxLat
  ) {
    return null;
  }

  return { minLon, minLat, maxLon, maxLat };
}

export function polygonBBox(rings: Position[][]): BBox {
  const positions = rings.flat();
  return positionsBBox(positions);
}

export function geometryBBox(geometry: Geometry): BBox {
  if (geometry.type === "Polygon") {
    return polygonBBox(geometry.coordinates);
  }

  if (geometry.type === "MultiPolygon") {
    return positionsBBox(geometry.coordinates.flat(2));
  }

  return {
    minLon: -180,
    minLat: -90,
    maxLon: 180,
    maxLat: 90
  };
}

function positionsBBox(positions: Position[]): BBox {
  const lons = positions.map((position) => position[0]);
  const lats = positions.map((position) => position[1]);

  return {
    minLon: Math.min(...lons),
    minLat: Math.min(...lats),
    maxLon: Math.max(...lons),
    maxLat: Math.max(...lats)
  };
}

export function bboxIntersects(first: BBox, second: BBox) {
  return !(
    first.maxLon < second.minLon ||
    first.minLon > second.maxLon ||
    first.maxLat < second.minLat ||
    first.minLat > second.maxLat
  );
}

export function bboxToParam(bbox: BBox) {
  return [bbox.minLon, bbox.minLat, bbox.maxLon, bbox.maxLat]
    .map((value) => value.toFixed(6))
    .join(",");
}
