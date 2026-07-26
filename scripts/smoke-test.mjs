const baseUrl = normalizeBaseUrl(process.argv[2] ?? "http://localhost:3000");

const checks = [
  {
    name: "home page",
    run: async () => {
      const response = await get("/");
      assertStatus(response, 200);
      const html = await response.text();
      assertIncludes(html, "Ireland Safety Index Navigator", "home page title");
      assertIncludes(html, "/_next/static/css/", "compiled CSS reference");
    }
  },
  {
    name: "health endpoint",
    run: async () => {
      const response = await get("/api/v1/health");
      assertStatus(response, 200);
    }
  },
  {
    name: "app config contract",
    run: async () => {
      const json = await getJson("/api/v1/app/config");
      assertEqual(json.contract?.production_ready, false, "app config production_ready");
      assertEqual(json.contract?.api_version, "v1", "app config api_version");
    }
  },
  {
    name: "map layer",
    run: async () => {
      const json = await getJson(
        "/api/v1/map-layer?bbox=-6.60,53.20,-6.05,53.50&zoom=12"
      );
      assertTruthy(json.layer_version, "map layer version");
      assertTruthy(
        json.feature_collection?.features?.length > 0,
        "map layer features"
      );
    }
  },
  {
    name: "Temple Bar search",
    run: async () => {
      const json = await getJson(
        "/api/v1/safety-score/address?query=Temple%20Bar"
      );
      assertEqual(json.area_id, "dublin-2", "Temple Bar area");
    }
  },
  {
    name: "Dundrum search",
    run: async () => {
      const json = await getJson("/api/v1/safety-score/address?query=Dundrum");
      assertEqual(json.area_id, "dublin-14", "Dundrum area");
    }
  },
  {
    name: "Sandyford search",
    run: async () => {
      const json = await getJson("/api/v1/safety-score/address?query=Sandyford");
      assertEqual(json.area_id, "dublin-18", "Sandyford area");
    }
  },
  {
    name: "Swords search",
    run: async () => {
      const json = await getJson("/api/v1/safety-score/address?query=Swords");
      assertEqual(json.area_id, "gda-fingal-swords", "Swords area");
    }
  },
  {
    name: "admin endpoint rejects missing token",
    run: async () => {
      const response = await get("/api/v1/admin/feedback");
      assertTruthy(
        response.status === 401 || response.status === 500,
        `admin reject status was ${response.status}`
      );
      const json = await response.json();
      assertTruthy(json.error?.code, "admin error code");
    }
  }
];

const results = [];

for (const check of checks) {
  try {
    await check.run();
    results.push({ name: check.name, ok: true });
  } catch (error) {
    results.push({
      name: check.name,
      ok: false,
      message: error instanceof Error ? error.message : String(error)
    });
  }
}

for (const result of results) {
  console.log(`${result.ok ? "PASS" : "FAIL"} ${result.name}${result.message ? `: ${result.message}` : ""}`);
}

const failed = results.filter((result) => !result.ok);

if (failed.length > 0) {
  console.error(`Smoke test failed: ${failed.length}/${results.length} checks failed.`);
  process.exit(1);
}

console.log(`Smoke test passed: ${results.length}/${results.length} checks passed for ${baseUrl}.`);

function normalizeBaseUrl(value) {
  return value.replace(/\/+$/, "");
}

async function get(path) {
  return fetch(`${baseUrl}${path}`);
}

async function getJson(path) {
  const response = await get(path);
  assertStatus(response, 200);
  return response.json();
}

function assertStatus(response, expectedStatus) {
  if (response.status !== expectedStatus) {
    throw new Error(`expected HTTP ${expectedStatus}, got ${response.status}`);
  }
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function assertIncludes(value, expected, label) {
  if (!value.includes(expected)) {
    throw new Error(`${label}: missing ${expected}`);
  }
}

function assertTruthy(value, label) {
  if (!value) {
    throw new Error(label);
  }
}
