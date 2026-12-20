import { randomUUID } from "crypto";
import { db } from "./db";
import { geocode, type GeoPlace } from "./nominatim";
import { searchCaptures, pickComparison, type Capture } from "./stac";

export interface StoredQuery {
  id: string;
  question: string;
  placeQuery: string;
  placeResolved: string;
  geocodeFallback: boolean;
  lat: number;
  lon: number;
  bbox: [number, number, number, number];
  leftCaptureId: string | null;
  rightCaptureId: string | null;
  createdAt: string;
  captures: Capture[];
}

export interface CreateQueryInput {
  question: string;
  place: string;
  days?: number;
}

export class PlaceNotFoundError extends Error {
  constructor(public placeQuery: string) {
    super(`Could not find place: ${placeQuery}`);
  }
}

interface QueryRow {
  id: string;
  question: string;
  place_query: string;
  place_resolved: string;
  geocode_fallback: number;
  lat: number;
  lon: number;
  bbox: string;
  left_capture: string | null;
  right_capture: string | null;
  created_at: string;
}

interface CaptureRow {
  capture_id: string;
  query_id: string;
  collection: string;
  source_label: string;
  datetime: string;
  cloud_cover: number | null;
  tile_template: string | null;
  preview_url: string | null;
  visual_href: string | null;
}

function rowToCapture(r: CaptureRow): Capture {
  return {
    id: r.capture_id,
    collection: r.collection,
    sourceLabel: r.source_label,
    datetime: r.datetime,
    cloudCover: r.cloud_cover,
    tileTemplate: r.tile_template,
    previewUrl: r.preview_url,
    visualHref: r.visual_href,
  };
}

function rowToQuery(r: QueryRow, captures: Capture[]): StoredQuery {
  return {
    id: r.id,
    question: r.question,
    placeQuery: r.place_query,
    placeResolved: r.place_resolved,
    geocodeFallback: r.geocode_fallback === 1,
    lat: r.lat,
    lon: r.lon,
    bbox: JSON.parse(r.bbox) as [number, number, number, number],
    leftCaptureId: r.left_capture,
    rightCaptureId: r.right_capture,
    createdAt: r.created_at,
    captures,
  };
}

export async function createQuery(input: CreateQueryInput): Promise<StoredQuery> {
  const question = input.question.trim();
  const placeQuery = input.place.trim();
  if (!placeQuery) throw new Error("A place is required");

  const place: GeoPlace | null = await geocode(placeQuery);
  if (!place) throw new PlaceNotFoundError(placeQuery);

  const captures = await searchCaptures(place.bbox, { days: input.days ?? 90 });
  const { left, right } = pickComparison(captures);

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  const insertQuery = db.prepare(`
    INSERT INTO queries (id, question, place_query, place_resolved, geocode_fallback, lat, lon, bbox, left_capture, right_capture, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertCapture = db.prepare(`
    INSERT INTO captures (query_id, capture_id, collection, source_label, datetime, cloud_cover, tile_template, preview_url, visual_href)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    insertQuery.run(
      id,
      question,
      placeQuery,
      place.displayName,
      place.isFallback ? 1 : 0,
      place.lat,
      place.lon,
      JSON.stringify(place.bbox),
      left?.id ?? null,
      right?.id ?? null,
      createdAt
    );
    for (const c of captures) {
      insertCapture.run(
        id,
        c.id,
        c.collection,
        c.sourceLabel,
        c.datetime,
        c.cloudCover,
        c.tileTemplate,
        c.previewUrl,
        c.visualHref
      );
    }
  });
  tx();

  return getQuery(id)!;
}

export function getQuery(id: string): StoredQuery | null {
  const row = db.prepare("SELECT * FROM queries WHERE id = ?").get(id) as
    | QueryRow
    | undefined;
  if (!row) return null;
  const capRows = db
    .prepare("SELECT * FROM captures WHERE query_id = ? ORDER BY datetime DESC")
    .all(id) as CaptureRow[];
  return rowToQuery(row, capRows.map(rowToCapture));
}

export interface QuerySummary {
  id: string;
  question: string;
  placeQuery: string;
  placeResolved: string;
  createdAt: string;
  captureCount: number;
  latestCapture: string | null;
}

export function listQueries(limit = 12): QuerySummary[] {
  const rows = db
    .prepare("SELECT * FROM queries ORDER BY created_at DESC LIMIT ?")
    .all(limit) as QueryRow[];
  const countStmt = db.prepare(
    "SELECT COUNT(*) AS n, MAX(datetime) AS latest FROM captures WHERE query_id = ?"
  );
  return rows.map((r) => {
    const c = countStmt.get(r.id) as { n: number; latest: string | null };
    return {
      id: r.id,
      question: r.question,
      placeQuery: r.place_query,
      placeResolved: r.place_resolved,
      createdAt: r.created_at,
      captureCount: c.n,
      latestCapture: c.latest,
    };
  });
}
