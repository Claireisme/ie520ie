export type FeedbackModerationResult = {
  ok: boolean;
  reason?: string;
};

const blockedPatterns = [
  /\b(kill|murder|terrorist)\b/i,
  /\b(race|ethnicity|religion)\b/i,
  /\b(passport|phone number|eircode)\b/i
];

export function checkFeedbackContent(comment: string): FeedbackModerationResult {
  const trimmed = comment.trim();

  if (trimmed.length > 500) {
    return {
      ok: false,
      reason: "Comment must be 500 characters or fewer."
    };
  }

  if (blockedPatterns.some((pattern) => pattern.test(trimmed))) {
    return {
      ok: false,
      reason: "Comment contains sensitive or unsupported content."
    };
  }

  return { ok: true };
}
