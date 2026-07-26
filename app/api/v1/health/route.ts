import { NextResponse } from "next/server";

import { createApiEnvelope } from "@/lib/api/contract";
import { recordApiMetric } from "@/lib/api/metrics";

export function GET(request: Request) {
  recordApiMetric({
    path: "/api/v1/health",
    method: "GET",
    status: 200
  });

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "none",
      data: {
        status: "ok",
        service: "ireland-safety-index-navigator",
        api_version: "v1"
      }
    })
  );
}
