import { apiError } from "@/lib/api/errors";

export function requireAdmin(request: Request) {
  const configuredToken = process.env.ADMIN_TOKEN;
  const providedToken = request.headers.get("x-admin-token");

  if (!configuredToken && process.env.NODE_ENV === "production") {
    return apiError(
      500,
      "ADMIN_TOKEN_NOT_CONFIGURED",
      "Admin token is not configured",
      {},
      request
    );
  }

  const expectedToken = configuredToken ?? "dev-admin-token";

  if (!providedToken || providedToken !== expectedToken) {
    return apiError(401, "UNAUTHORIZED", "Admin token is required", {}, request);
  }

  return null;
}
