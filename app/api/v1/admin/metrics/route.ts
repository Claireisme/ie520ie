import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin/auth";
import { cacheHeaders } from "@/lib/api/cache";
import { getApiMetrics } from "@/lib/api/metrics";

export function GET(request: Request) {
  const authError = requireAdmin(request);

  if (authError) {
    return authError;
  }

  return NextResponse.json(
    {
      metrics: getApiMetrics()
    },
    {
      headers: cacheHeaders.none
    }
  );
}
