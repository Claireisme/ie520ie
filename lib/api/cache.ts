export const cacheHeaders = {
  short: {
    "Cache-Control": "public, max-age=60, stale-while-revalidate=300"
  },
  medium: {
    "Cache-Control": "public, max-age=300, stale-while-revalidate=900"
  },
  long: {
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400"
  },
  none: {
    "Cache-Control": "private, no-store"
  }
};
