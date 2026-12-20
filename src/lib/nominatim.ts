// Free geocoding via OpenStreetMap Nominatim.
// Respect their usage policy: max 1 request/second and a proper User-Agent.

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT =
  process.env.TERRALENS_USER_AGENT ||
  "TerraLens/0.1 (satellite imagery demo; github.com/namanarora1609-netizen/TerraLens)";

export interface GeoPlace {
  displayName: string;
  lat: number;
  lon: number;
  /** [west, south, east, north] */
  bbox: [number, number, number, number];
  /** The exact string Nominatim matched (may differ from what the user typed) */
  matchedQuery: string;
  /** true when we had to drop leading words to find a match */
  isFallback: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface NominatimRow {
  display_name: string;
  lat: string;
  lon: string;
  boundingbox: string[]; // [south, north, west, east]
}

async function nominatimLookup(
  q: string
): Promise<{ name: string; lat: number; lon: number; bboxRaw: string[] } | null> {
  const url = `${NOMINATIM_URL}?q=${encodeURIComponent(q)}&format=json&limit=1`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as NominatimRow[];
    if (!rows.length) return null;
    return {
      name: rows[0].display_name,
      lat: parseFloat(rows[0].lat),
      lon: parseFloat(rows[0].lon),
      bboxRaw: rows[0].boundingbox,
    };
  } catch {
    return null;
  }
}

/** Guarantee a bbox big enough for imagery search and map framing. */
export function normalizeBbox(
  west: number,
  south: number,
  east: number,
  north: number
): [number, number, number, number] {
  let [w, s, e, n] = [west, south, east, north];
  if (e < w) [w, e] = [e, w];
  if (n < s) [s, n] = [n, s];
  const minSpan = 0.02; // ~2 km, so tiny POI bboxes still intersect a satellite granule
  if (e - w < minSpan) {
    const c = (w + e) / 2;
    w = c - minSpan / 2;
    e = c + minSpan / 2;
  }
  if (n - s < minSpan) {
    const c = (s + n) / 2;
    s = c - minSpan / 2;
    n = c + minSpan / 2;
  }
  return [w, s, e, n];
}

export async function geocode(rawQuery: string): Promise<GeoPlace | null> {
  const q = rawQuery.trim();
  if (!q) return null;

  // Progressive fallback: "Stargate data centre, Abilene, Texas" may not be a
  // mapped feature, so retry with progressively fewer leading segments.
  const parts = q.split(",").map((p) => p.trim()).filter(Boolean);
  const attempts = [q];
  for (let i = 1; i < parts.length; i++) attempts.push(parts.slice(i).join(", "));

  for (let i = 0; i < attempts.length; i++) {
    if (i > 0) await sleep(1100); // Nominatim rate limit: 1 req/s
    const hit = await nominatimLookup(attempts[i]);
    if (!hit) continue;
    const [south, north, west, east] = hit.bboxRaw.map(parseFloat);
    return {
      displayName: hit.name,
      lat: hit.lat,
      lon: hit.lon,
      bbox: normalizeBbox(west, south, east, north),
      matchedQuery: attempts[i],
      isFallback: i > 0,
    };
  }
  return null;
}
