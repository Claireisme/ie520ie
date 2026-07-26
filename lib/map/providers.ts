export type MapProvider = {
  name: string;
  tileUrl: string;
  attribution: string;
};

export const mapProvider: MapProvider = {
  name: "OpenStreetMap",
  tileUrl:
    process.env.NEXT_PUBLIC_MAP_TILE_URL ??
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ?? "© OpenStreetMap contributors"
};
