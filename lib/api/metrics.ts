type ApiMetric = {
  path: string;
  method: string;
  status: number;
  created_at: string;
};

const metrics: ApiMetric[] = [];

export function recordApiMetric(metric: Omit<ApiMetric, "created_at">) {
  metrics.push({
    ...metric,
    created_at: new Date().toISOString()
  });

  if (metrics.length > 500) {
    metrics.shift();
  }
}

export function getApiMetrics() {
  return metrics;
}
