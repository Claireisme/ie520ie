import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { cacheHeaders } from "@/lib/api/cache";
import { createApiEnvelope } from "@/lib/api/contract";
import { apiError } from "@/lib/api/errors";
import { recordApiMetric } from "@/lib/api/metrics";
import { getAreaFeatureCollection, getAreasByBBox } from "@/lib/areas/repository";
import { parseBBox } from "@/lib/geo/bbox";
import { getLatestLayerVersion } from "@/lib/layers/versions";

export function GET(request: Request) {
  const url = new URL(request.url);
  const bbox = parseBBox(url.searchParams.get("bbox"));
  const zoom = Number(url.searchParams.get("zoom") ?? "12");

  if (!bbox) {
    recordApiMetric({
      path: "/api/v1/map-layer",
      method: "GET",
      status: 400
    });

    return apiError(
      400,
      "INVALID_BBOX",
      "bbox must use minLon,minLat,maxLon,maxLat",
      {},
      request
    );
  }

  if (!Number.isFinite(zoom) || zoom < 0 || zoom > 22) {
    recordApiMetric({
      path: "/api/v1/map-layer",
      method: "GET",
      status: 400
    });

    return apiError(400, "INVALID_ZOOM", "zoom must be between 0 and 22", {}, request);
  }

  const featureCollection = getAreaFeatureCollection(getAreasByBBox(bbox));
  const serialized = JSON.stringify(featureCollection);
  const dataHash = createHash("sha256").update(serialized).digest("hex");
  const latestVersion =
    getLatestLayerVersion("dublin_gda_prototype") ??
    getLatestLayerVersion("dublin_seed");

  recordApiMetric({
    path: "/api/v1/map-layer",
    method: "GET",
    status: 200
  });

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "medium",
      dataVersion: latestVersion?.version ?? `seed-${dataHash.slice(0, 12)}`,
      data: {
        layer_version: latestVersion?.version ?? `seed-${dataHash.slice(0, 12)}`,
        data_hash: latestVersion?.data_hash ?? dataHash,
        generated_at: latestVersion?.generated_at ?? new Date().toISOString(),
        area_scope: latestVersion?.area_scope ?? "dublin_gda_prototype",
        zoom,
        feature_collection: featureCollection
      }
    }),
    {
      headers: cacheHeaders.medium
    }
  );
}
