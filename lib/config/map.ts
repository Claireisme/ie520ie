import type { LatLngExpression } from "leaflet";

export const dublinDefaultView = {
  center: [53.3498, -6.2603] satisfies LatLngExpression,
  zoom: 12,
  minZoom: 6,
  maxZoom: 18
};
