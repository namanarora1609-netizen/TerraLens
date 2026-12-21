// Free satellite imagery discovery + rendering. Zero signup required.
//
// Discovery: element84 "earth-search" STAC API (AWS Open Data, no key)
//   - Sentinel-2 L2A (10 m, revisit ~5 days)
//   - Landsat 9/8 Collection 2 Surface Reflectance (30 m, revisit ~16 days)
// Rendering: TiTiler demo instance renders the public Sentinel-2 COGs into
//   map tiles with no API key. Landsat COGs on AWS are requester-pays, so for
//   Landsat we fall back to the STAC item's public quicklook preview instead.

export interface Capture {
  id: string;
  collection: string;
  sourceLabel: string;
  /** ISO 8601 capture datetime */
  datetime: string;
  cloudCover: number | null;
  /** MapLibre raster tiles URL template — null when we can only show a quicklook */
  tileTemplate: string | null;
  /** Static preview image (quicklook) — always available */
  previewUrl: string | null;
  visualHref: string | null;
}

const EARTH_SEARCH_URL =
  process.env.EARTH_SEARCH_URL || "https://earth-search.aws.element84.com/v1";
const TITILER_URL = process.env.TITILER_URL || "https://titiler.xyz";

const COLLECTION_META: Record<string, { label: string; tileable: boolean }> = {
  "sentinel-2-c1-l2a": { label: "Sentinel-2 (10 m)", tileable: true },
  "sentinel-2-l2a": { label: "Sentinel-2 (10 m)", tileable: true },
  "landsat-c2l2-sr": { label: "Landsat 9/8 (30 m)", tileable: false },
};

export type BBox = [number, number, number, number]; // [west, south, east, north]

export function bboxPolygon(bbox: BBox) {
  const [w, s, e, n] = bbox;
  return {
    type: "Polygon" as const,
    coordinates: [
      [
        [w, s],
        [e, s],
        [e, n],
        [w, n],
        [w, s],
      ],
    ],
  };
}

/**
 * Tile template served through the app's own proxy
 * (src/app/api/imagery/tile) because the TiTiler demo sends no CORS headers.
 */
function tileUrlFor(visualHref: string): string {
  const enc = encodeURIComponent(visualHref);
  return `/api/imagery/tile/{z}/{x}/{y}?url=${enc}`;
}

export async function searchCaptures(
  bbox: BBox,
  opts: { days?: number; maxCloud?: number; limit?: number; fromISO?: string; toISO?: string } = {}
): Promise<Capture[]> {
  const days = opts.days ?? 90;
  const maxCloud = opts.maxCloud ?? 70;
  const limit = opts.limit ?? 40;

  const end = opts.toISO ? new Date(opts.toISO) : new Date();
  const start = opts.fromISO
    ? new Date(opts.fromISO)
    : new Date(end.getTime() - days * 24 * 3600 * 1000);

  const body = {
    collections: Object.keys(COLLECTION_META),
    intersects: bboxPolygon(bbox),
    datetime: `${start.toISOString()}/${end.toISOString()}`,
    query: { "eo:cloud_cover": { lt: maxCloud } },
    sortby: [{ field: "properties.datetime", direction: "desc" }],
    limit,
  };

  const res = await fetch(`${EARTH_SEARCH_URL}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`STAC search failed (${res.status})`);
  }
  const data = (await res.json()) as {
    features?: Array<Record<string, unknown>>;
  };

  const captures: Capture[] = [];
  for (const f of data.features ?? []) {
    const collection = f.collection as string;
    const meta = COLLECTION_META[collection];
    if (!meta) continue;
    const assets = (f.assets ?? {}) as Record<string, { href?: string }>;
    const props = (f.properties ?? {}) as Record<string, unknown>;
    const visual = assets["visual"]?.href ?? null;
    const preview =
      assets["rendered_preview"]?.href ?? assets["thumbnail"]?.href ?? null;
    captures.push({
      id: f.id as string,
      collection,
      sourceLabel: meta.label,
      datetime: (props["datetime"] as string) ?? "",
      cloudCover: (props["eo:cloud_cover"] as number) ?? null,
      tileTemplate: meta.tileable && visual ? tileUrlFor(visual) : null,
      previewUrl: preview,
      visualHref: visual,
    });
  }
  return captures;
}

/**
 * Pick the two captures to compare side by side. Prefer full-resolution
 * tileable captures (Sentinel-2) so both panes render as zoomable tiles, and
 * make sure the two captures are from different acquisition passes (Sentinel-2
 * granule neighbours share a datetime).
 */
function dateOf(c: Capture): string {
  return (c.datetime ?? "").slice(0, 10);
}

/** "S2C_T14SMA_20261219T171729_L2A" -> "S2C_T14SMA_L2A" (same granule family) */
function granuleKey(id: string): string {
  return id
    .split("_")
    .filter((t) => !/^\d{8}T/.test(t))
    .join("_");
}

export function pickComparison(
  captures: Capture[]
): { left: Capture | null; right: Capture | null } {
  const sorted = [...captures].sort((a, b) =>
    (b.datetime ?? "").localeCompare(a.datetime ?? "")
  );
  const tileable = sorted.filter((c) => c.tileTemplate);
  const primary = tileable.length >= 2 ? tileable : sorted;
  if (primary.length === 0) return { left: null, right: null };
  if (primary.length === 1) return { left: primary[0], right: null };
  const left = primary[0];
  // "right" must be from a genuinely earlier date; prefer the same granule so
  // both panes cover the same ground (neighbouring granules share a pass).
  const sameFamily = primary.filter(
    (c) => c.id !== left.id && granuleKey(c.id) === granuleKey(left.id) && dateOf(c) !== dateOf(left)
  );
  const right =
    sameFamily[0] ??
    primary.find((c) => c.id !== left.id && dateOf(c) !== dateOf(left)) ??
    primary[1];
  return { left, right };
}
