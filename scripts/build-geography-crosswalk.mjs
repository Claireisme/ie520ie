import fs from "node:fs";

const areaMapPath = new URL(
  "../data/seed/garda-division-area-map.v1.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/geography-crosswalk.json",
  import.meta.url
);

const areaMap = JSON.parse(fs.readFileSync(areaMapPath, "utf8"));

const crosswalk = {
  version: "geography_crosswalk_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  source_status: "manual_estimate_pending_boundary_import",
  source_geography: areaMap.source_geography,
  target_geography: areaMap.display_geography,
  preferred_boundary_sources: [
    {
      id: "garda_administration_boundaries",
      name: "Garda Administration Boundaries Map",
      url: "https://www.arcgis.com/home/item.html?id=647d12feb1444d63bb24f672ff6d9ffa",
      role: "official_or_operational_garda_boundary_candidate"
    },
    {
      id: "cso_garda_district_boundaries_2011",
      name: "CSO Census 2011 Garda Districts boundary file",
      url: "https://data.gov.ie/dataset/census-2011-boundary-files/resource/aa5460b5-7bf4-466a-ae9f-3953e323ca79",
      role: "historic_garda_boundary_candidate"
    }
  ],
  caveats: [
    "Current rows are manual estimates for pipeline development only.",
    "A production crosswalk must use boundary overlap percentages.",
    "Garda administrative geography can change and should be date-versioned."
  ],
  rows: areaMap.areas.map((area) => ({
    area_id: area.area_id,
    area_name: area.area_name,
    source_geography_id: area.garda_division_code,
    source_geography_name: area.garda_division_name,
    source_geography_type: areaMap.source_geography,
    target_geography_type: areaMap.display_geography,
    overlap_percent: null,
    population_weight: null,
    match_quality: area.match_quality,
    confidence: area.confidence,
    status: "manual_estimate_pending_boundary_overlap"
  }))
};

fs.writeFileSync(outputPath, `${JSON.stringify(crosswalk, null, 2)}\n`);
console.log(`Wrote ${crosswalk.rows.length} geography crosswalk rows.`);
