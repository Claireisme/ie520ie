import { NextResponse } from "next/server";

import { apiError } from "@/lib/api/errors";
import { cacheHeaders } from "@/lib/api/cache";
import { createApiEnvelope } from "@/lib/api/contract";
import { getAreaById } from "@/lib/areas/repository";

type RouteContext = {
  params: Promise<{
    area_id: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { area_id: areaId } = await context.params;
  const area = getAreaById(areaId);

  if (!area) {
    return apiError(404, "AREA_NOT_FOUND", "Area not found", {
      area_id: areaId
    }, request);
  }

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "medium",
      dataVersion: area.properties.updated_at,
      data: {
        area
      }
    }),
    {
      headers: cacheHeaders.medium
    }
  );
}
