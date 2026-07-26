import fs from "node:fs";
import path from "node:path";
import type { MultiPolygon, Polygon } from "geojson";

import placesSeed from "@/data/seed/places.seed.json";
import { getAreaFeatureCollection } from "@/lib/areas/repository";

export type GeocodingProvider = "local_seed" | "local_cache" | "nominatim";
export type CoordinateSource = "seed" | "cache" | "openstreetmap_nominatim";
export type GeocodingStatus =
  | "matched_local_seed"
  | "matched_local_cache"
  | "matched_nominatim"
  | "not_found"
  | "provider_disabled"
  | "provider_error";

export type GeocodeResult = {
  query: string;
  label: string;
  lat: number;
  lon: number;
  area_id?: string;
  provider: GeocodingProvider;
  cache_hit: boolean;
  confidence: number;
  status: GeocodingStatus;
  coordinate_source: CoordinateSource;
};

type LocalPlace = {
  query: string;
  label: string;
  lat: number;
  lon: number;
  source: "local_seed";
};

type CachedPlace = {
  query: string;
  label: string;
  lat: number;
  lon: number;
  provider: "nominatim";
  confidence: number;
  created_at: string;
};

const places = placesSeed as LocalPlace[];
const memoryCache = new Map<string, GeocodeResult>();
const cachePath = path.join(process.cwd(), "data/runtime/geocode-cache.json");
const dublinViewbox = "-6.55,53.20,-6.05,53.50";
let lastNominatimRequestAt = 0;

export async function geocodeQuery(query: string): Promise<GeocodeResult | null> {
  const normalizedQuery = normalizeQuery(query);

  if (!normalizedQuery) {
    return null;
  }

  const memoryMatch = memoryCache.get(normalizedQuery);

  if (memoryMatch) {
    return {
      ...memoryMatch,
      cache_hit: true
    };
  }

  const localMatch = geocodeLocalQuery(normalizedQuery);

  if (localMatch) {
    memoryCache.set(normalizedQuery, localMatch);
    return localMatch;
  }

  const cachedMatch = geocodeCachedQuery(normalizedQuery);

  if (cachedMatch) {
    memoryCache.set(normalizedQuery, cachedMatch);
    return cachedMatch;
  }

  if (!isNominatimEnabled()) {
    return null;
  }

  const nominatimMatch = await geocodeNominatim(query, normalizedQuery);

  if (nominatimMatch) {
    memoryCache.set(normalizedQuery, nominatimMatch);
    writeCache(nominatimMatch);
  }

  return nominatimMatch;
}

export function getGeocodingProviderMode() {
  return {
    local_seed: true,
    local_cache: true,
    nominatim: isNominatimEnabled(),
    nominatim_user_agent_configured: Boolean(process.env.NOMINATIM_USER_AGENT)
  };
}

function geocodeLocalQuery(normalizedQuery: string): GeocodeResult | null {
  const areaMatch = geocodeAreaQuery(normalizedQuery);

  if (areaMatch) {
    return areaMatch;
  }

  const exactMatch =
    places.find((place) => normalizeQuery(place.query) === normalizedQuery) ??
    places.find((place) => normalizeQuery(place.label) === normalizedQuery);

  const partialMatch =
    exactMatch ??
    places.find((place) => normalizeQuery(place.label).includes(normalizedQuery));

  if (!partialMatch) {
    return null;
  }

  return {
    query: normalizedQuery,
    label: partialMatch.label,
    lat: partialMatch.lat,
    lon: partialMatch.lon,
    provider: "local_seed",
    cache_hit: false,
    confidence: exactMatch ? 0.95 : 0.78,
    status: "matched_local_seed",
    coordinate_source: "seed"
  };
}

function geocodeAreaQuery(normalizedQuery: string): GeocodeResult | null {
  const areas = getAreaFeatureCollection().features;
  const exactMatch = areas.find((area) =>
    getAreaSearchTerms(area.properties.id, area.properties.name).some(
      (term) => normalizeQuery(term) === normalizedQuery
    )
  );
  const partialMatch =
    exactMatch ??
    areas.find((area) =>
      getAreaSearchTerms(area.properties.id, area.properties.name).some((term) =>
        normalizeQuery(term).includes(normalizedQuery)
      )
    );

  if (!partialMatch) {
    return null;
  }

  const center = geometryCenter(partialMatch.geometry);

  return {
    query: normalizedQuery,
    label: partialMatch.properties.name,
    lat: center.lat,
    lon: center.lon,
    area_id: partialMatch.properties.id,
    provider: "local_seed",
    cache_hit: false,
    confidence: exactMatch ? 0.98 : 0.84,
    status: "matched_local_seed",
    coordinate_source: "seed"
  };
}

function getAreaSearchTerms(areaId: string, areaName: string) {
  const normalizedId = areaId.replace(/^gda-/, "").replace(/^eircode-/, "");
  const baseTerms = [
    areaId,
    normalizedId,
    areaName,
    areaName.replace(/\//g, " "),
    areaName.replace(/\s*\/\s*/g, " / ")
  ];

  if (/^dublin-\d/.test(areaId)) {
    baseTerms.push(areaId.replace("-", " "));
  }

  if (/^eircode-/.test(areaId)) {
    baseTerms.push(areaId.replace("eircode-", ""));
    baseTerms.push(areaId.replace("-", " "));
  }

  return [...new Set(baseTerms)];
}

function geometryCenter(geometry: Polygon | MultiPolygon) {
  const coordinates =
    geometry.type === "Polygon"
      ? geometry.coordinates.flat(1)
      : geometry.coordinates.flat(2);
  const totals = coordinates.reduce(
    (sum, [lon, lat]) => ({
      lon: sum.lon + lon,
      lat: sum.lat + lat
    }),
    { lon: 0, lat: 0 }
  );

  return {
    lat: totals.lat / coordinates.length,
    lon: totals.lon / coordinates.length
  };
}

function geocodeCachedQuery(normalizedQuery: string): GeocodeResult | null {
  const cachedPlaces = safeReadCache();
  const cached = cachedPlaces.find(
    (place) => normalizeQuery(place.query) === normalizedQuery
  );

  if (!cached) {
    return null;
  }

  return {
    query: normalizedQuery,
    label: cached.label,
    lat: cached.lat,
    lon: cached.lon,
    provider: "local_cache",
    cache_hit: true,
    confidence: cached.confidence,
    status: "matched_local_cache",
    coordinate_source: "cache"
  };
}

async function geocodeNominatim(
  originalQuery: string,
  normalizedQuery: string
): Promise<GeocodeResult | null> {
  await waitForNominatimSlot();

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("addressdetails", "0");
  url.searchParams.set("countrycodes", "ie");
  url.searchParams.set("bounded", "1");
  url.searchParams.set("viewbox", dublinViewbox);
  url.searchParams.set("q", originalQuery);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          process.env.NOMINATIM_USER_AGENT ??
          "IrelandSafetyIndexNavigator/0.1 local-development"
      }
    });

    if (!response.ok) {
      return null;
    }

    const results = (await response.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
      importance?: number;
    }>;
    const first = results[0];

    if (!first?.lat || !first.lon) {
      return null;
    }

    const lat = Number(first.lat);
    const lon = Number(first.lon);

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return null;
    }

    return {
      query: normalizedQuery,
      label: first.display_name ?? originalQuery,
      lat,
      lon,
      provider: "nominatim",
      cache_hit: false,
      confidence: Math.max(0.5, Math.min(0.9, first.importance ?? 0.65)),
      status: "matched_nominatim",
      coordinate_source: "openstreetmap_nominatim"
    };
  } catch {
    return null;
  }
}

function isNominatimEnabled() {
  return process.env.GEOCODING_PROVIDER === "nominatim";
}

async function waitForNominatimSlot() {
  const elapsed = Date.now() - lastNominatimRequestAt;
  const waitMs = Math.max(0, 1100 - elapsed);

  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  lastNominatimRequestAt = Date.now();
}

function safeReadCache(): CachedPlace[] {
  try {
    return JSON.parse(fs.readFileSync(cachePath, "utf8")) as CachedPlace[];
  } catch {
    return [];
  }
}

function writeCache(result: GeocodeResult) {
  const cachedPlaces = safeReadCache();
  const existingIndex = cachedPlaces.findIndex(
    (place) => normalizeQuery(place.query) === result.query
  );
  const row: CachedPlace = {
    query: result.query,
    label: result.label,
    lat: result.lat,
    lon: result.lon,
    provider: "nominatim",
    confidence: result.confidence,
    created_at: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    cachedPlaces[existingIndex] = row;
  } else {
    cachedPlaces.push(row);
  }

  fs.writeFileSync(cachePath, `${JSON.stringify(cachedPlaces, null, 2)}\n`);
}

function normalizeQuery(query: string) {
  return query
    .trim()
    .toLowerCase()
    .replace(/[,&/()-]/g, " ")
    .replace(/\s+/g, " ");
}
