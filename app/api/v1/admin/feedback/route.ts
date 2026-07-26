import { NextResponse } from "next/server";

import { apiError } from "@/lib/api/errors";
import { requireAdmin } from "@/lib/admin/auth";
import {
  readFeedback,
  updateFeedbackStatus,
  updateFeedbackStatuses,
  type UserFeedback
} from "@/lib/feedback/store";

type ReviewBody = {
  id?: string;
  ids?: string[];
  status?: UserFeedback["status"];
  review_reason?: string;
};

const reviewStatuses: UserFeedback["status"][] = [
  "approved",
  "rejected",
  "flagged"
];

export async function GET(request: Request) {
  const authError = requireAdmin(request);

  if (authError) {
    return authError;
  }

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const areaId = url.searchParams.get("area_id")?.trim().toLowerCase() ?? "";
  const query = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const sort = url.searchParams.get("sort") ?? "newest";
  const feedback = await readFeedback();
  const filtered = feedback
    .filter((item) => (status ? item.status === status : true))
    .filter((item) => (areaId ? item.area_id.toLowerCase().includes(areaId) : true))
    .filter((item) =>
      query
        ? `${item.area_id} ${item.comment} ${item.status} ${item.review_reason ?? ""}`
            .toLowerCase()
            .includes(query)
        : true
    )
    .sort((first, second) => {
      if (sort === "oldest") {
        return first.created_at.localeCompare(second.created_at);
      }

      if (sort === "rating_high") {
        return second.rating - first.rating;
      }

      if (sort === "rating_low") {
        return first.rating - second.rating;
      }

      if (sort === "area") {
        return first.area_id.localeCompare(second.area_id);
      }

      return second.created_at.localeCompare(first.created_at);
    });

  const summary = feedback.reduce(
    (counts, item) => {
      counts.total += 1;
      counts[item.status] += 1;
      return counts;
    },
    {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      flagged: 0
    }
  );

  return NextResponse.json({
    feedback: filtered,
    summary,
    filters: {
      status,
      area_id: areaId || null,
      q: query || null,
      sort
    }
  });
}

export async function PATCH(request: Request) {
  const authError = requireAdmin(request);

  if (authError) {
    return authError;
  }

  let body: ReviewBody;

  try {
    body = (await request.json()) as ReviewBody;
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON", {}, request);
  }

  const ids = body.ids?.length ? body.ids : body.id ? [body.id] : [];

  if (ids.length === 0) {
    return apiError(
      400,
      "INVALID_FEEDBACK_ID",
      "id or ids is required",
      {},
      request
    );
  }

  if (!body.status || !reviewStatuses.includes(body.status)) {
    return apiError(
      400,
      "INVALID_STATUS",
      "status must be approved, rejected, or flagged",
      {},
      request
    );
  }

  const reason = body.review_reason?.trim() ?? "";

  if (body.status === "flagged" && reason.length < 3) {
    return apiError(
      400,
      "FLAG_REASON_REQUIRED",
      "review_reason is required when flagging feedback",
      {},
      request
    );
  }

  const updated =
    ids.length === 1
      ? await updateFeedbackStatus(ids[0], body.status, reason)
      : await updateFeedbackStatuses(ids, body.status, reason);

  if (!updated || (Array.isArray(updated) && updated.length === 0)) {
    return apiError(404, "FEEDBACK_NOT_FOUND", "Feedback not found", {}, request);
  }

  return NextResponse.json({
    feedback: Array.isArray(updated) ? updated : updated,
    updated_count: Array.isArray(updated) ? updated.length : 1
  });
}
