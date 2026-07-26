import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { cacheHeaders } from "@/lib/api/cache";
import { createApiEnvelope } from "@/lib/api/contract";
import { apiError } from "@/lib/api/errors";
import { getAreaById } from "@/lib/areas/repository";
import { checkFeedbackContent } from "@/lib/feedback/moderation";
import { checkFeedbackRateLimit } from "@/lib/feedback/rateLimit";
import { appendFeedback, type UserFeedback } from "@/lib/feedback/store";

type FeedbackRequestBody = {
  area_id?: string;
  rating?: number;
  comment?: string;
  tags?: string[];
  lat?: number;
  lon?: number;
};

export async function POST(request: Request) {
  const clientId =
    request.headers.get("x-forwarded-for") ??
    request.headers.get("x-real-ip") ??
    "anonymous-local";
  const rateLimit = checkFeedbackRateLimit(clientId);

  if (!rateLimit.ok) {
    return apiError(429, "RATE_LIMITED", "Too many feedback submissions", {
      reset_at: rateLimit.resetAt
    }, request);
  }

  let body: FeedbackRequestBody;

  try {
    body = (await request.json()) as FeedbackRequestBody;
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON", {}, request);
  }

  const areaId = body.area_id?.trim();
  const rating = Number(body.rating);
  const comment = body.comment?.trim() ?? "";

  if (!areaId || !getAreaById(areaId)) {
    return apiError(
      400,
      "INVALID_AREA",
      "area_id is required and must exist",
      {},
      request
    );
  }

  if (!Number.isInteger(rating) || rating < 0 || rating > 100) {
    return apiError(
      400,
      "INVALID_RATING",
      "rating must be an integer from 0 to 100",
      {},
      request
    );
  }

  const moderation = checkFeedbackContent(comment);

  if (!moderation.ok) {
    return apiError(
      400,
      "COMMENT_REJECTED",
      moderation.reason ?? "Comment rejected",
      {},
      request
    );
  }

  const feedback: UserFeedback = {
    id: randomUUID(),
    user_id: null,
    area_id: areaId,
    lat: typeof body.lat === "number" ? body.lat : null,
    lon: typeof body.lon === "number" ? body.lon : null,
    rating,
    comment,
    tags: Array.isArray(body.tags) ? body.tags.slice(0, 5) : [],
    status: "pending",
    weight: 0.25,
    created_at: new Date().toISOString(),
    moderated_at: null
  };

  await appendFeedback(feedback);

  return NextResponse.json(
    createApiEnvelope({
      request,
      cacheProfile: "none",
      dataVersion: feedback.created_at,
      data: {
        id: feedback.id,
        status: feedback.status,
        message:
          "Feedback received. It will not affect map scores until reviewed and aggregated.",
        remaining_submissions: rateLimit.remaining
      }
    }),
    { status: 201, headers: cacheHeaders.none }
  );
}
