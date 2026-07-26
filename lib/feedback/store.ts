import fs from "node:fs/promises";
import path from "node:path";

const feedbackPath = path.join(process.cwd(), "data/runtime/user-feedback.json");

export type UserFeedback = {
  id: string;
  user_id: string | null;
  area_id: string;
  lat: number | null;
  lon: number | null;
  rating: number;
  comment: string;
  tags: string[];
  status: "pending" | "approved" | "rejected" | "flagged";
  weight: number;
  review_reason?: string | null;
  created_at: string;
  moderated_at: string | null;
};

export async function appendFeedback(feedback: UserFeedback) {
  const existing = await readFeedback();
  existing.push(feedback);
  await fs.writeFile(feedbackPath, `${JSON.stringify(existing, null, 2)}\n`);
}

export async function updateFeedbackStatus(
  feedbackId: string,
  status: UserFeedback["status"],
  reviewReason?: string | null
) {
  const existing = await readFeedback();
  const feedback = existing.find((item) => item.id === feedbackId);

  if (!feedback) {
    return null;
  }

  feedback.status = status;
  feedback.review_reason = reviewReason?.trim() || null;
  feedback.moderated_at = new Date().toISOString();
  await fs.writeFile(feedbackPath, `${JSON.stringify(existing, null, 2)}\n`);

  return feedback;
}

export async function updateFeedbackStatuses(
  feedbackIds: string[],
  status: UserFeedback["status"],
  reviewReason?: string | null
) {
  const existing = await readFeedback();
  const idSet = new Set(feedbackIds);
  const moderatedAt = new Date().toISOString();
  const updated: UserFeedback[] = [];

  for (const feedback of existing) {
    if (!idSet.has(feedback.id)) {
      continue;
    }

    feedback.status = status;
    feedback.review_reason = reviewReason?.trim() || null;
    feedback.moderated_at = moderatedAt;
    updated.push(feedback);
  }

  await fs.writeFile(feedbackPath, `${JSON.stringify(existing, null, 2)}\n`);

  return updated;
}

export async function readFeedback(): Promise<UserFeedback[]> {
  try {
    const raw = await fs.readFile(feedbackPath, "utf8");
    return JSON.parse(raw) as UserFeedback[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}
