import { randomUUID } from "node:crypto";

export const apiContract = {
  api_version: "v1",
  contract_version: "2026-07-26.1",
  minimum_supported_app_version: "0.1.0",
  stability: "mvp_contract",
  production_ready: false,
  deprecation_policy: {
    additive_changes_without_version_bump: true,
    breaking_changes_require_new_api_version: true,
    minimum_notice_days: 90
  }
} as const;

export type CacheProfile = "none" | "short" | "medium" | "long";

const cacheProfileSeconds: Record<CacheProfile, number> = {
  none: 0,
  short: 60,
  medium: 300,
  long: 3600
};

export function createApiEnvelope<T>({
  data,
  request,
  cacheProfile,
  dataVersion
}: {
  data: T;
  request: Request;
  cacheProfile: CacheProfile;
  dataVersion?: string | null;
}) {
  const requestUrl = new URL(request.url);

  return {
    ...data,
    contract: apiContract,
    meta: {
      request_id: randomUUID(),
      generated_at: new Date().toISOString(),
      cache_profile: cacheProfile,
      cache_ttl_seconds: cacheProfileSeconds[cacheProfile],
      data_version: dataVersion ?? null,
      path: requestUrl.pathname
    }
  };
}
