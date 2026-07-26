import fs from "node:fs";

const areasPath = new URL("../data/seed/areas.seed.json", import.meta.url);
const baselineInputPath = new URL(
  "../data/seed/baseline-v0-inputs.json",
  import.meta.url
);
const outputPath = new URL(
  "../data/seed/areas.baseline-v0.generated.json",
  import.meta.url
);

const areas = JSON.parse(fs.readFileSync(areasPath, "utf8"));
const baseline = JSON.parse(fs.readFileSync(baselineInputPath, "utf8"));
const baselineByAreaId = new Map(
  baseline.areas.map((area) => [area.area_id, area])
);

const generated = {
  ...areas,
  features: areas.features.map((feature) => {
    const input = baselineByAreaId.get(feature.properties.id);

    if (!input) {
      return feature;
    }

    const score = Math.round(
      input.official_crime_signal * baseline.weights.official_crime_signal +
        input.public_realm_context_signal *
          baseline.weights.public_realm_context_signal
    );

    return {
      ...feature,
      properties: {
        ...feature.properties,
        score,
        confidence: input.confidence,
        updated_at: "2026-07-23",
        sources: [
          "baseline_v0",
          "cso_crime_justice",
          "garda_statistics",
          "smart_dublin"
        ],
        source_notes: baseline.notes
      }
    };
  })
};

fs.writeFileSync(outputPath, `${JSON.stringify(generated, null, 2)}\n`);
console.log(`Generated ${generated.features.length} baseline_v0 areas.`);
