import fs from "node:fs";

const outputPath = new URL(
  "../data/raw/boundaries/boundary-resource-status.json",
  import.meta.url
);

const shouldRefresh = process.argv.includes("--refresh");

const resources = [
  {
    id: "autoaddress_dublin_postcode_boundaries",
    name: "Dublin Postcode Boundaries - autoaddress.ie",
    publisher: "Autoaddress.ie",
    role: "dublin_postal_and_eircode_display_boundary_candidate",
    url: "https://zenodo.org/records/4589220",
    download_url:
      "https://zenodo.org/records/4589220/files/dublin_postcode_boundaries_autoaddress.geojson?download=1",
    license: "CC-BY-4.0",
    status: "selected_display_boundary_candidate"
  },
  {
    id: "tailte_cso_small_area_2022_generalised_20m_csv",
    name: "CSO Small Areas 2022 - Generalised 20m - CSV",
    publisher: "Tailte Eireann",
    role: "small_area_boundary_candidate",
    url: "https://data.gov.ie/en_GB/dataset/cso-small-areas-national-statistical-boundaries-2022-generalised-20m1/resource/2c65ba51-33be-4669-a342-2715c0cef548",
    download_url:
      "https://data-osi.opendata.arcgis.com/api/download/v1/items/9472cff586d74f2ba3c240d4344c5720/csv?layers=0",
    license: "CC-BY-4.0",
    status: "selected_pending_download"
  },
  {
    id: "cso_urban_areas_2022_generalised_20m",
    name: "CSO Urban Areas - National Statistical Boundaries - 2022 - Generalised 20m",
    publisher: "Tailte Eireann / Central Statistics Office Ireland",
    role: "gda_town_level_display_boundary_candidate",
    url: "https://data.gov.ie/dataset/cso-urban-areas-national-statistical-boundaries-2022-generalised-20m",
    download_url:
      "https://data-osi.opendata.arcgis.com/api/download/v1/items/5468708d36454d1f95a3ff23cbaeb2f5/geojson?layers=5",
    license: "CC-BY-4.0",
    status: "selected_gda_display_boundary_candidate"
  },
  {
    id: "cso_garda_district_boundaries_2011_zip",
    name: "CSO Census 2011 Garda Districts boundary file",
    publisher: "Central Statistics Office Ireland",
    role: "historic_garda_boundary_fallback",
    url: "https://data.gov.ie/dataset/census-2011-boundary-files/resource/aa5460b5-7bf4-466a-ae9f-3953e323ca79",
    download_url:
      "https://www.cso.ie/en/media/csoie/census/census2011boundaryfiles/Garda_Districts.zip",
    license: "CC-BY-4.0",
    status: "selected_historic_fallback"
  }
];

fs.mkdirSync(new URL("../data/raw/boundaries/", import.meta.url), {
  recursive: true
});

const status = {
  version: "boundary_resource_status_v1",
  generated_at: new Date().toISOString(),
  refresh_attempted: shouldRefresh,
  production_ready: false,
  notes: [
    "These resources support future boundary-overlap crosswalks.",
    "Current app areas are prototype postal-district polygons, so boundary joins still need review."
  ],
  resources: []
};

for (const resource of resources) {
  const record = {
    ...resource,
    http_status: null,
    content_type: null,
    content_length: null,
    probe_status: shouldRefresh ? "pending_probe" : "not_probed_offline_mode",
    response_sample: null,
    error: null
  };

  if (shouldRefresh) {
    try {
      const response = await fetch(resource.download_url, {
        redirect: "follow"
      });
      record.http_status = response.status;
      record.content_type = response.headers.get("content-type");
      record.content_length = response.headers.get("content-length");
      const sample = await response.text();
      record.response_sample = sample.slice(0, 500);
      record.probe_status = classifyBoundaryResponse(record);
    } catch (error) {
      record.probe_status = "probe_failed";
      record.error = error instanceof Error ? error.message : String(error);
    }
  }

  status.resources.push(record);
}

fs.writeFileSync(outputPath, `${JSON.stringify(status, null, 2)}\n`);
console.log(`Wrote ${status.resources.length} boundary resource status rows.`);

function classifyBoundaryResponse(record) {
  if (record.http_status && record.http_status >= 400) {
    return "http_error";
  }

  if (record.response_sample?.includes('"status":"Pending"')) {
    return "download_generation_pending";
  }

  if (
    record.content_type?.includes("zip") ||
    record.content_type?.includes("csv") ||
    record.response_sample?.includes(",")
  ) {
    return "download_ready";
  }

  return "needs_manual_review";
}
