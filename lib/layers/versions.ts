import layerVersions from "@/data/runtime/map-layer-versions.json";

export type MapLayerVersion = {
  id: string;
  version: string;
  area_scope: string;
  data_hash: string;
  generated_at: string;
  expires_at: string | null;
  notes: string;
};

export function getLatestLayerVersion(areaScope: string) {
  const versions = layerVersions as MapLayerVersion[];

  return versions
    .filter((version) => version.area_scope === areaScope)
    .sort((first, second) =>
      second.generated_at.localeCompare(first.generated_at)
    )[0];
}
