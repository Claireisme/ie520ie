import { NextResponse } from "next/server";

import { cacheHeaders } from "@/lib/api/cache";
import { createApiEnvelope } from "@/lib/api/contract";
import { apiError } from "@/lib/api/errors";
import { recordApiMetric } from "@/lib/api/metrics";
import { findAreaByCoordinates, getAreaById } from "@/lib/areas/repository";
import { geocodeQuery, getGeocodingProviderMode } from "@/lib/search/geocoder";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get("query")?.trim() ?? "";

  if (!query) {
    recordApiMetric({
      path: "/api/v1/safety-score/address",
      method: "GET",
      status: 400
    });

    return apiError(400, "INVALID_QUERY", "query is required", {}, request);
  }

  const place = await geocodeQuery(query);

  if (!place) {
    recordApiMetric({
      path: "/api/v1/safety-score/address",
      method: "GET",
      status: 404
    });

    return apiError(
      404,
      "ADDRESS_NOT_FOUND",
      "No geocoding match is available for this query",
      {
        query,
        geocoding_status: "not_found",
        geocoding_providers: getGeocodingProviderMode()
      },
      request
    );
  }

  const area = place.area_id
    ? getAreaById(place.area_id)
    : findAreaByCoordinates({
        lat: place.lat,
        lon: place.lon
      });

  if (!area) {
    recordApiMetric({
      path: "/api/v1/safety-score/address",
      method: "GET",
      status: 404
    });

    return apiError(
      404,
      "AREA_NOT_COVERED",
      "Address was geocoded but no safety score is available for this location",
      {
        query,
        matched_address: place.label,
        lat: place.lat,
        lon: place.lon,
        geocoding_provider: place.provider,
        geocoding_status: place.status,
        geocoding_cache_hit: place.cache_hit,
        geocoding_confidence: place.confidence,
        coordinate_source: place.coordinate_source
      },
      request
    );
  }

  const { properties } = area;

  recordApiMetric({
    path: "/api/v1/safety-score/address",
    method: "GET",
    status: 200
  });

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "long",
      dataVersion: properties.updated_at,
      data: {
        query,
        matched_query: place.label,
        matched_address: place.label,
        geocoding_provider: place.provider,
        geocoding_status: place.status,
        geocoding_cache_hit: place.cache_hit,
        geocoding_confidence: place.confidence,
        coordinate_source: place.coordinate_source,
        coordinates: {
          lat: place.lat,
          lon: place.lon
        },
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
      headers: cacheHeaders.long
    }
  );
}
