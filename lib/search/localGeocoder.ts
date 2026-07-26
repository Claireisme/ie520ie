import placesSeed from "@/data/seed/places.seed.json";

export type LocalPlace = {
  query: string;
  label: string;
  lat: number;
  lon: number;
  source: "local_seed";
};

const places = placesSeed as LocalPlace[];
const cache = new Map<string, LocalPlace>();

export function geocodeLocalQuery(query: string): LocalPlace | null {
  const normalizedQuery = normalizeQuery(query);

  if (!normalizedQuery) {
    return null;
  }

  const cached = cache.get(normalizedQuery);

  if (cached) {
    return cached;
  }

  const exactMatch =
    places.find((place) => normalizeQuery(place.query) === normalizedQuery) ??
    places.find((place) => normalizeQuery(place.label) === normalizedQuery);

  if (exactMatch) {
    cache.set(normalizedQuery, exactMatch);
    return exactMatch;
  }

  const partialMatch = places.find((place) =>
    normalizeQuery(place.label).includes(normalizedQuery)
  );

  if (partialMatch) {
    cache.set(normalizedQuery, partialMatch);
    return partialMatch;
  }

  return null;
}

function normalizeQuery(query: string) {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}
