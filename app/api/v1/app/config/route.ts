import { NextResponse } from "next/server";

import { cacheHeaders } from "@/lib/api/cache";
import { apiContract, createApiEnvelope } from "@/lib/api/contract";
import { getGeocodingProviderMode } from "@/lib/search/geocoder";

export function GET(request: Request) {
  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "long",
      dataVersion: apiContract.contract_version,
      data: {
        api_version: apiContract.api_version,
        contract_version: apiContract.contract_version,
        minimum_supported_app_version: apiContract.minimum_supported_app_version,
        default_view: {
          center: {
            lat: 53.3498,
            lon: -6.2603
          },
          zoom: 12
        },
        endpoints: {
          health: "/api/v1/health",
          safety_score: "/api/v1/safety-score?lat={lat}&lon={lon}",
          address_score: "/api/v1/safety-score/address?query={query}",
          areas_bbox: "/api/v1/areas?bbox={minLon},{minLat},{maxLon},{maxLat}",
          area_detail: "/api/v1/areas/{area_id}",
          map_layer:
            "/api/v1/map-layer?bbox={minLon},{minLat},{maxLon},{maxLat}&zoom={zoom}",
          feedback: "/api/v1/feedback"
        },
        cache_ttl_seconds: {
          safety_score: 60,
          address_score: 3600,
          areas: 300,
          map_layer: 300
        },
        geocoding: {
          providers: getGeocodingProviderMode(),
          cache: "data/runtime/geocode-cache.json",
          address_score_returns_geocoding_status: true
        },
        privacy: {
          store_precise_location_history_by_default: false,
          show_confidence_and_updated_at: true
        },
        response_contract: {
          success_envelope_fields: ["contract", "meta"],
          error_envelope_fields: ["error", "contract", "meta"],
          breaking_changes_require_new_api_version: true,
          supported_geometry_types: ["Polygon", "MultiPolygon"],
          score_status_values: [
            "prototype_not_production",
            "v1_review_candidate_not_production",
            "gda_prototype_not_production"
          ],
          coverage_scope_values: ["dublin_core", "greater_dublin_area"],
          gda_publication_status_values: [
            "gda_candidate_score_published_for_review",
            "gda_blocked_boundary_published_for_context"
          ],
          v1_readiness_status_values: [
            "v1_review_ready",
            "candidate_calibration_only",
            "blocked",
            "gda_candidate_review_ready"
          ],
          stable_score_fields: [
            "score",
            "level",
            "color",
            "area",
            "area_id",
            "confidence",
            "updated_at",
            "score_version",
            "score_production_status",
            "eligible_for_v1_review",
            "v1_readiness_status",
            "score_explanation",
            "official_alert"
          ]
        }
      }
    }),
    {
      headers: cacheHeaders.long
    }
  );
}
