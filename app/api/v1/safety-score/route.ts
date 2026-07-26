import { NextResponse } from "next/server";

import { cacheHeaders } from "@/lib/api/cache";
import { createApiEnvelope } from "@/lib/api/contract";
import { apiError } from "@/lib/api/errors";
import { recordApiMetric } from "@/lib/api/metrics";
import { findAreaByCoordinates } from "@/lib/areas/repository";

export function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    recordApiMetric({
      path: "/api/v1/safety-score",
      method: "GET",
      status: 400
    });

    return apiError(
      400,
      "INVALID_COORDINATES",
      "lat and lon are required numbers",
      {},
      request
    );
  }

  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    recordApiMetric({
      path: "/api/v1/safety-score",
      method: "GET",
      status: 400
    });

    return apiError(
      400,
      "COORDINATES_OUT_OF_RANGE",
      "lat or lon is out of range",
      {
        lat,
        lon
      },
      request
    );
  }

  const area = findAreaByCoordinates({ lat, lon });

  if (!area) {
    recordApiMetric({
      path: "/api/v1/safety-score",
      method: "GET",
      status: 404
    });

    return apiError(
      404,
      "AREA_NOT_COVERED",
      "No safety score is available for this coordinate",
      {
        lat,
        lon
      },
      request
    );
  }

  const { properties } = area;

  recordApiMetric({
    path: "/api/v1/safety-score",
    method: "GET",
    status: 200
  });

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "short",
      dataVersion: properties.updated_at,
      data: {
        score: properties.score,
        level: properties.level,
        color: properties.color,
        area: properties.name,
        area_id: properties.id,
        confidence: properties.confidence,
        updated_at: properties.updated_at,
        sources: properties.sources,
        candidate_crime_signal: properties.candidate_crime_signal,
        official_alert: properties.official_alert,
        scoring_readiness_status: properties.scoring_readiness_status,
        scoring_readiness_label: properties.scoring_readiness_label,
        score_version: properties.score_version ?? "baseline_v0_prototype",
        score_production_status:
          properties.score_production_status ?? "prototype_not_production",
        eligible_for_v1_review: properties.eligible_for_v1_review ?? false,
        v1_readiness_status: properties.v1_readiness_status ?? "blocked",
        v1_readiness_label: properties.v1_readiness_label ?? null,
        v1_review_blockers: properties.v1_review_blockers ?? [],
        candidate_score_calibration_applied:
          properties.candidate_score_calibration_applied ?? false,
        candidate_score_calibration:
          properties.candidate_score_calibration ?? null,
        score_explanation: properties.score_explanation ?? null
      }
    }),
    {
      headers: cacheHeaders.short
    }
  );
}
