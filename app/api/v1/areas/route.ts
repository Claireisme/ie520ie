import { NextResponse } from "next/server";

import { apiError } from "@/lib/api/errors";
import { cacheHeaders } from "@/lib/api/cache";
import { createApiEnvelope } from "@/lib/api/contract";
import { recordApiMetric } from "@/lib/api/metrics";
import { getAreaFeatureCollection, getAreasByBBox } from "@/lib/areas/repository";
import { parseBBox } from "@/lib/geo/bbox";

export function GET(request: Request) {
  const url = new URL(request.url);
  const bboxParam = url.searchParams.get("bbox");

  if (!bboxParam) {
    recordApiMetric({
      path: "/api/v1/areas",
      method: "GET",
      status: 200
    });

    return NextResponse.json(
      createApiEnvelope({
        request,
        cacheProfile: "medium",
        dataVersion: "areas-current",
        data: {
          feature_collection: getAreaFeatureCollection()
        }
      }),
      {
        headers: cacheHeaders.medium
      }
    );
  }

  const bbox = parseBBox(bboxParam);

  if (!bbox) {
    recordApiMetric({
      path: "/api/v1/areas",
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

  recordApiMetric({
    path: "/api/v1/areas",
    method: "GET",
    status: 200
  });

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "medium",
      dataVersion: "areas-current",
      data: {
        feature_collection: getAreaFeatureCollection(getAreasByBBox(bbox))
      }
    }),
    {
      headers: cacheHeaders.medium
    }
  );
}
