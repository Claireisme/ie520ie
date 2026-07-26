import fs from "node:fs";

const currentAreasPath = new URL("../data/runtime/areas.current.json", import.meta.url);
const boundarySelectionPath = new URL(
  "../data/processed/gda-display-boundary-selection.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/processed/gda-fallback-display-boundaries.geojson",
  import.meta.url
);
const manifestPath = new URL(
  "../data/processed/gda-fallback-boundary-prep.json",
  import.meta.url
);

const currentAreas = readJson(currentAreasPath);
const boundarySelection = readJson(boundarySelectionPath);
const sourceFeatureById = new Map(
  currentAreas.features.map((feature) => [feature.properties.id, feature])
);

const fallbackDefinitions = [
  {
    area_id: "gda-south-dublin-tallaght",
    area_name: "Tallaght",
    component_area_ids: ["dublin-24"],
    fallback_method: "postcode_district_proxy",
    review_note:
      "Uses Dublin 24 postcode district as a fallback proxy for Tallaght until a finer boundary is selected."
  },
  {
    area_id: "gda-south-dublin-clondalkin",
    area_name: "Clondalkin",
    component_area_ids: ["dublin-22"],
    fallback_method: "postcode_district_proxy",
    review_note:
      "Uses Dublin 22 postcode district as a fallback proxy for Clondalkin until a finer boundary is selected."
  },
  {
    area_id: "gda-dlr-dun-laoghaire-blackrock",
    area_name: "Dun Laoghaire / Blackrock",
    component_area_ids: ["eircode-a94", "eircode-a96"],
    fallback_method: "eircode_routing_key_composite",
    review_note:
      "Uses A94 and A96 routing-key polygons as a fallback composite for Dun Laoghaire / Blackrock."
  },
  {
    area_id: "gda-dlr-dundrum-sandyford",
    area_name: "Dundrum / Sandyford",
    component_area_ids: ["dublin-14", "dublin-16", "dublin-18"],
    fallback_method: "postcode_district_composite",
    review_note:
      "Uses Dublin 14, Dublin 16, and Dublin 18 postcode districts as a broad fallback composite for Dundrum / Sandyford."
  }
];

const fallbackCandidateIds = new Set(
  boundarySelection.candidate_selections
    .filter((candidate) => candidate.status === "needs_fallback_boundary")
    .map((candidate) => candidate.candidate_id)
);

const features = fallbackDefinitions.map((definition) => {
  if (!fallbackCandidateIds.has(definition.area_id)) {
    throw new Error(
      `Fallback definition ${definition.area_id} is not listed as needing fallback boundary.`
    );
  }

  const sourceFeatures = definition.component_area_ids.map((areaId) => {
    const feature = sourceFeatureById.get(areaId);

    if (!feature) {
      throw new Error(`Missing fallback component area: ${areaId}`);
    }

    return feature;
  });

  return {
    type: "Feature",
    properties: {
      id: definition.area_id,
      name: definition.area_name,
      type: "gda_fallback_display_boundary",
      fallback_method: definition.fallback_method,
      source_component_area_ids: definition.component_area_ids,
      source_component_names: sourceFeatures.map((feature) => feature.properties.name),
      source_boundary_ids: [
        "autoaddress_dublin_postcode_boundaries",
        "dublin_runtime_reviewed_postcode_layer"
      ],
      geometry_crs: "EPSG:4326 WGS84",
      production_ready: false,
      map_publication_status: "prepared_not_published_pending_overlap_rebuild",
      review_note: definition.review_note,
      caveats: [
        "Fallback boundary is a postcode or routing-key proxy, not a fine official neighbourhood boundary.",
        "Prepared for GDA data admission step 2 only; denominator, Garda overlap, readiness, and map publication must be rebuilt in later steps.",
        "Do not treat this fallback geometry as production-ready."
      ]
    },
    geometry: combineGeometry(sourceFeatures)
  };
});

const output = {
  type: "FeatureCollection",
  name: "gda_fallback_display_boundaries_wgs84_not_map_published",
  generated_at: new Date().toISOString(),
  production_ready: false,
  features
};
const manifest = {
  version: "gda_fallback_boundary_prep_v1",
  generated_at: output.generated_at,
  production_ready: false,
  active_mainline: "gda_data_admission_hardening",
  mainline_progress: {
    step: 2,
    total_steps: 5,
    status: "complete",
    next_step: "rebuild_gda_denominator_and_overlap"
  },
  source_inputs: {
    current_areas: "data/runtime/areas.current.json",
    boundary_selection: "data/processed/gda-display-boundary-selection.json"
  },
  outputs: {
    fallback_display_boundaries:
      "data/processed/gda-fallback-display-boundaries.geojson"
  },
  summary: {
    fallback_candidate_count: fallbackDefinitions.length,
    prepared_boundary_count: features.length,
    component_area_count: new Set(
      fallbackDefinitions.flatMap((definition) => definition.component_area_ids)
    ).size,
    production_ready_count: features.filter(
      (feature) => feature.properties.production_ready === true
    ).length
  },
  next_action:
    "Use these fallback display boundaries in the GDA denominator and Garda overlap rebuild.",
  caveats: [
    "This step prepares fallback display boundaries only.",
    "The public map layer remains unchanged until the later readiness and publication step."
  ]
};

writeJson(outputPath, output);
writeJson(manifestPath, manifest);

console.log(
  `Prepared ${features.length} GDA fallback display boundaries from ${manifest.summary.component_area_count} reviewed Dublin postcode/routing-key components.`
);
console.log("Next action: rebuild GDA denominator and overlap.");

function combineGeometry(featuresToCombine) {
  const polygons = featuresToCombine.flatMap((feature) => {
    if (feature.geometry.type === "Polygon") {
      return [feature.geometry.coordinates];
    }

    if (feature.geometry.type === "MultiPolygon") {
      return feature.geometry.coordinates;
    }

    throw new Error(`Unsupported geometry type: ${feature.geometry.type}`);
  });

  return {
    type: "MultiPolygon",
    coordinates: polygons
  };
}

function readJson(fileUrl) {
  return JSON.parse(fs.readFileSync(fileUrl, "utf8"));
}

function writeJson(fileUrl, value) {
  fs.writeFileSync(fileUrl, `${JSON.stringify(value, null, 2)}\n`);
}
