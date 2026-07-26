import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { apiContract } from "@/lib/api/contract";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
  request?: Request
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        details: details ?? {}
      },
      contract: apiContract,
      meta: {
        request_id: randomUUID(),
        generated_at: new Date().toISOString(),
        cache_profile: "none",
        cache_ttl_seconds: 0,
        data_version: null,
        path: request ? new URL(request.url).pathname : null
      }
    },
    { status }
  );
}
