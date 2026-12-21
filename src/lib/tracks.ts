// Phase 3: Track mode — saved assets with a standing question and a re-check
// cadence; each re-check appends a dated reading to the track's timeline.

import { randomUUID } from "crypto";
import { db } from "./db";
import { geocode, type GeoPlace } from "./nominatim";
import { searchCaptures, pickComparison, type Capture, type BBox } from "./stac";
import { runAnalysisPipeline, type AnalysisResult, type EvidenceImage } from "./ai/pipeline";

export interface Track {
  id: string;
  userId: string | null;
  name: string;
  placeResolved: string;
  bbox: BBox;
  standingQuestion: string;
  cadenceDays: number;
  lastCaptureDatetime: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface Reading {
  id: string;
  trackId: string;
  leftCaptureId: string | null;
  rightCaptureId: string | null;
  verdict: string;
  answerMd: string;
  confidence: string;
  provider: string;
  model: string;
  evidence: EvidenceImage[];
  createdAt: string;
}

interface TrackRow {
  id: string;
  user_id: string | null;
  name: string;
  place_resolved: string;
  bbox: string;
  standing_question: string;
  cadence_days: number;
  last_capture_datetime: string | null;
  is_demo: number;
  created_at: string;
}

interface ReadingRow {
  id: string;
  track_id: string;
  left_capture_id: string | null;
  right_capture_id: string | null;
  verdict: string;
  answer_md: string;
  confidence: string;
  provider: string;
  model: string;
  evidence_json: string;
  created_at: string;
}

function rowToTrack(r: TrackRow): Track {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    placeResolved: r.place_resolved,
    bbox: JSON.parse(r.bbox) as BBox,
    standingQuestion: r.standing_question,
    cadenceDays: r.cadence_days,
    lastCaptureDatetime: r.last_capture_datetime,
    isDemo: r.is_demo === 1,
    createdAt: r.created_at,
  };
}

function rowToReading(r: ReadingRow): Reading {
  return {
    id: r.id,
    trackId: r.track_id,
    leftCaptureId: r.left_capture_id,
    rightCaptureId: r.right_capture_id,
    verdict: r.verdict,
    answerMd: r.answer_md,
    confidence: r.confidence,
    provider: r.provider,
    model: r.model,
    evidence: JSON.parse(r.evidence_json) as EvidenceImage[],
    createdAt: r.created_at,
  };
}

export function trackSummary(t: Track, readingCount: number, latest: string | null) {
  return {
    id: t.id,
    name: t.name,
    placeResolved: t.placeResolved,
    standingQuestion: t.standingQuestion,
    cadenceDays: t.cadenceDays,
    isDemo: t.isDemo,
    readingCount,
    latestReading: latest,
    createdAt: t.createdAt,
  };
}

export interface TrackSummary {
  id: string;
  name: string;
  placeResolved: string;
  standingQuestion: string;
  cadenceDays: number;
  isDemo: boolean;
  readingCount: number;
  latestReading: string | null;
  createdAt: string;
}

export async function createTrack(input: {
  userId: string | null;
  name: string;
  place: string;
  standingQuestion: string;
  cadenceDays: number;
  isDemo?: boolean;
}): Promise<Track> {
  const place: GeoPlace | null = await geocode(input.place);
  if (!place) throw new Error(`Could not find place: ${input.place}`);

  const captures = await searchCaptures(place.bbox, { days: 90 });
  const { left, right } = pickComparison(captures);

  const track: Track = {
    id: randomUUID(),
    userId: input.userId,
    name: input.name.trim(),
    placeResolved: place.displayName,
    bbox: place.bbox,
    standingQuestion: input.standingQuestion.trim() || "What is changing here?",
    cadenceDays: Math.max(1, Math.min(input.cadenceDays || 5, 30)),
    lastCaptureDatetime: (right ?? left)?.datetime ?? null,
    isDemo: input.isDemo ?? false,
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO tracks (id, user_id, name, place_resolved, bbox, standing_question, cadence_days, last_capture_datetime, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    track.id,
    track.userId,
    track.name,
    track.placeResolved,
    JSON.stringify(track.bbox),
    track.standingQuestion,
    track.cadenceDays,
    track.lastCaptureDatetime,
    track.isDemo ? 1 : 0,
    track.createdAt
  );

  // seed an initial reading from the historical comparison, if imagery exists
  if (left && right) {
    try {
      const result = await runPipelineForTrack(track, left, right);
      appendReading(track.id, result, left.id, right.id, right.datetime ?? null);
    } catch {
      // initial reading is best-effort; the track still exists
    }
  }
  return getTrack(track.id)!;
}

export function getTrack(id: string): Track | null {
  const row = db.prepare(`SELECT * FROM tracks WHERE id = ?`).get(id) as TrackRow | undefined;
  return row ? rowToTrack(row) : null;
}

export function listTracks(userId: string | null): TrackSummary[] {
  const rows = (
    userId
      ? db
          .prepare(`SELECT * FROM tracks WHERE user_id = ? OR is_demo = 1 ORDER BY created_at DESC`)
          .all(userId)
      : db.prepare(`SELECT * FROM tracks WHERE is_demo = 1 ORDER BY created_at DESC`).all()
  ) as TrackRow[];
  const countStmt = db.prepare(
    `SELECT COUNT(*) AS n, MAX(created_at) AS latest FROM readings WHERE track_id = ?`
  );
  return rows.map((r) => {
    const t = rowToTrack(r);
    const c = countStmt.get(t.id) as { n: number; latest: string | null };
    return trackSummary(t, c.n, c.latest);
  });
}

export function listReadings(trackId: string, limit = 50): Reading[] {
  const rows = db
    .prepare(`SELECT * FROM readings WHERE track_id = ? ORDER BY created_at DESC LIMIT ?`)
    .all(trackId, limit) as ReadingRow[];
  return rows.map(rowToReading);
}

export function appendReading(
  trackId: string,
  result: AnalysisResult,
  leftId: string | null,
  rightId: string | null,
  rightDatetime: string | null = null
): Reading {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO readings (id, track_id, left_capture_id, right_capture_id, verdict, answer_md, confidence, provider, model, evidence_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    trackId,
    leftId,
    rightId,
    result.verdict,
    result.answerMd,
    result.confidence,
    result.provider,
    result.model,
    JSON.stringify(result.evidence),
    now
  );
  db.prepare(`UPDATE tracks SET last_capture_datetime = ? WHERE id = ?`).run(rightDatetime, trackId);
  return {
    id,
    trackId,
    leftCaptureId: leftId,
    rightCaptureId: rightId,
    verdict: result.verdict,
    answerMd: result.answerMd,
    confidence: result.confidence,
    provider: result.provider,
    model: result.model,
    evidence: result.evidence,
    createdAt: now,
  };
}

/**
 * Run the Phase 2 pipeline for a track. The pipeline takes a StoredQuery-shaped
 * object; for tracks we synthesise one keyed to the reading.
 */
async function runPipelineForTrack(
  track: Track,
  left: Capture,
  right: Capture
): Promise<AnalysisResult> {
  // The pipeline writes audit rows keyed to a queries(id) FK, so each track run
  // gets a real query row (marked with the track name as its place query).
  const runId = randomUUID();
  db.prepare(
    `INSERT INTO queries (id, question, place_query, place_resolved, geocode_fallback, lat, lon, bbox, left_capture, right_capture, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    runId,
    track.standingQuestion,
    `track:${track.name}`,
    track.placeResolved,
    0,
    (track.bbox[1] + track.bbox[3]) / 2,
    (track.bbox[0] + track.bbox[2]) / 2,
    JSON.stringify(track.bbox),
    left.id,
    right.id,
    new Date().toISOString()
  );
  const synthetic = {
    id: runId,
    question: track.standingQuestion,
    placeQuery: track.name,
    placeResolved: track.placeResolved,
    geocodeFallback: false,
    lat: (track.bbox[1] + track.bbox[3]) / 2,
    lon: (track.bbox[0] + track.bbox[2]) / 2,
    bbox: track.bbox,
    leftCaptureId: left.id,
    rightCaptureId: right.id,
    createdAt: new Date().toISOString(),
    captures: [right, left],
  };
  return runAnalysisPipeline(
    synthetic as Parameters<typeof runAnalysisPipeline>[0],
    left,
    right,
    () => {} // no SSE needed for background re-checks
  );
}

export interface RecheckOutcome {
  status: "reading" | "no-new-imagery";
  reading?: Reading;
  message?: string;
}

/**
 * Re-check one track: look for captures newer than the last reading; if found,
 * run the pipeline on the freshest pair and append a dated reading.
 */
export async function recheckTrack(track: Track): Promise<RecheckOutcome> {
  const fromISO = track.lastCaptureDatetime
    ? new Date(new Date(track.lastCaptureDatetime).getTime() + 1000).toISOString()
    : new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();

  const captures = await searchCaptures(track.bbox, {
    fromISO,
    limit: 20,
  });
  if (captures.length === 0) {
    return {
      status: "no-new-imagery",
      message: `No new imagery since ${
        track.lastCaptureDatetime ? track.lastCaptureDatetime.slice(0, 10) : "the last reading"
      }. Sentinel-2 revisits every ~5 days (weather permitting).`,
    };
  }

  const { left, right } = pickComparison(captures);
  if (!left || !right) {
    return { status: "no-new-imagery", message: "Only one usable capture in the window so far." };
  }
  // Only append a reading for imagery strictly newer than the last reading.
  if (
    track.lastCaptureDatetime &&
    (right.datetime ?? "").localeCompare(track.lastCaptureDatetime) <= 0
  ) {
    return {
      status: "no-new-imagery",
      message: `No imagery newer than ${track.lastCaptureDatetime.slice(0, 10)} yet. Sentinel-2 revisits every ~5 days (weather permitting).`,
    };
  }

  const result = await runPipelineForTrack(track, left, right);
  const reading = appendReading(track.id, result, left.id, right.id, right.datetime ?? null);
  return { status: "reading", reading };
}

/** All tracks that are due for a re-check based on their cadence. */
export function dueTracks(now = new Date()): Track[] {
  const rows = db.prepare(`SELECT * FROM tracks`).all() as TrackRow[];
  return rows
    .map(rowToTrack)
    .filter((t) => {
      const latest = db
        .prepare(`SELECT MAX(created_at) AS latest FROM readings WHERE track_id = ?`)
        .get(t.id) as { latest: string | null };
      if (!latest.latest) return true;
      return now.getTime() - new Date(latest.latest).getTime() >= t.cadenceDays * 24 * 3600 * 1000;
    });
}
