import fs from "node:fs";

const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const registryPath = new URL(
  "../data/seed/baseline-v1-source-registry.json",
  import.meta.url
);
const inputsOutputPath = new URL(
  "../data/seed/baseline-v1-inputs.json",
  import.meta.url
);
const areasOutputPath = new URL(
  "../data/seed/areas.baseline-v1.generated.json",
  import.meta.url
);

const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));
const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));

const weights = registry.scoring_weights;
const selectedSourceIds = registry.sources.map((source) => source.id);

const inputs = {
  version: "baseline_v1",
  generated_at: new Date().toISOString(),
  production_ready: false,
  generated_from: registry.version,
  scoring_weights: weights,
  notes: [
    "This is a baseline_v1 scaffold output.",
    "Official CSO/PxStat crime counts have not been imported yet.",
    "Scores use existing prototype values as temporary placeholders with low confidence.",
    "Do not publish these values as official crime-derived scores."
  ],
  areas: areas.features.map((feature) => {
    const prototypeScore = feature.properties.score;
    const confidenceSignal = Math.round(feature.properties.confidence * 100);
    const crimeRateSignal = clampScore(prototypeScore);
    const publicRealmContextSignal = clampScore(
      Math.round(prototypeScore * 0.85 + confidenceSignal * 0.15)
    );
    const dataConfidenceSignal = Math.min(45, confidenceSignal);

    return {
      area_id: feature.properties.id,
      area_name: feature.properties.name,
      signal_status: "placeholder_pending_import",
      geography_match_quality: "postal_district_display_only",
      crime_rate_signal: crimeRateSignal,
      public_realm_context_signal: publicRealmContextSignal,
      data_confidence_signal: dataConfidenceSignal,
      confidence: Number((dataConfidenceSignal / 100).toFixed(2)),
      source_ids: selectedSourceIds,
      caveats: [
        "No official crime extract has been joined to this area yet.",
        "Current values preserve the MVP pipeline shape only."
      ]
    };
  })
};

const inputByAreaId = new Map(inputs.areas.map((area) => [area.area_id, area]));

const generated = {
  ...areas,
  metadata: {
    version: "baseline_v1",
    production_ready: false,
    generated_at: inputs.generated_at,
    source_registry: "data/seed/baseline-v1-source-registry.json",
    caveat:
      "Scaffold output only. Do not treat as official crime-derived scoring."
  },
  features: areas.features.map((feature) => {
    const input = inputByAreaId.get(feature.properties.id);
    const score = Math.round(
      input.crime_rate_signal * weights.crime_rate_signal +
        input.public_realm_context_signal * weights.public_realm_context_signal +
        input.data_confidence_signal * weights.data_confidence_signal
    );

    return {
      ...feature,
      properties: {
        ...feature.properties,
        score,
        confidence: input.confidence,
        updated_at: "2026-07-24",
        sources: input.source_ids,
        signal_status: input.signal_status,
        geography_match_quality: input.geography_match_quality,
        source_notes: inputs.notes,
        caveats: input.caveats
      }
    };
  })
};

fs.writeFileSync(inputsOutputPath, `${JSON.stringify(inputs, null, 2)}\n`);
fs.writeFileSync(areasOutputPath, `${JSON.stringify(generated, null, 2)}\n`);

console.log(
  `Generated baseline_v1 scaffold for ${generated.features.length} areas.`
);

function clampScore(value) {
  return Math.max(0, Math.min(100, Number(value)));
}
