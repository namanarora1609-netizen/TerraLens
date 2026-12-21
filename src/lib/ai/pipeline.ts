// Phase 2 pipeline: question planner -> imagery analysis -> answer composer.
// Streams progress events; logs every model call + evidence image to SQLite.

import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { aiConfig, complete, type ImageInput, type ProviderName } from "./provider";
import type { Capture, BBox } from "@/lib/stac";
import type { StoredQuery } from "@/lib/queries";

export interface AnalysisPlan {
  compareDates: string[];
  lookFor: string[];
  measurements: string[];
  rationale: string;
}

export interface AnalysisObservations {
  changed: string[];
  measurements: string[];
  confidence: string;
}

export interface EvidenceImage {
  captureId: string;
  dateLabel: string;
  tileUrl: string; // app-relative URL an <img> can load
}

export interface StreamEvent {
  stage: "plan" | "observations" | "answer" | "done" | "error";
  [key: string]: unknown;
}

export interface AnalysisResult {
  plan: AnalysisPlan;
  observations: AnalysisObservations;
  verdict: string;
  answerMd: string;
  confidence: string;
  provider: ProviderName;
  model: string;
  methodLine: string;
  evidence: EvidenceImage[];
}

const TILE_Z = 11;

function lonToTileX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function latToTileY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

function absoluteTileUrl(template: string, z: number, x: number, y: number): string {
  const concrete = template.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
  if (concrete.startsWith("http")) return concrete;
  return concrete;
}

/** Fetch the 2x2 tile patch centred on the bbox for one capture. */
async function fetchEvidenceTiles(
  capture: Capture,
  bbox: BBox,
  origin: string
): Promise<ImageInput[]> {
  const template = capture.tileTemplate;
  if (!template) return []; // quicklook-only (Landsat): skip vision input
  const [w, s, e, n] = bbox;
  const cx = lonToTileX((w + e) / 2, TILE_Z);
  const cy = latToTileY((s + n) / 2, TILE_Z);
  const images: ImageInput[] = [];
  const offs = [
    [-1, -1],
    [0, -1],
    [-1, 0],
    [0, 0],
  ];
  for (const [dx, dy] of offs) {
    const url = `${origin}${absoluteTileUrl(template, TILE_Z, cx + dx, cy + dy)}`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      images.push({ mime: "image/png", dataBase64: buf.toString("base64") });
    } catch {
      // a missing edge tile is fine — the patch is 2x2 for redundancy
    }
  }
  return images;
}

export function dateLabel(iso: string): string {
  if (!iso) return "date unknown";
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)}`;
}

function logModelCall(
  queryId: string,
  stage: string,
  provider: ProviderName,
  model: string,
  promptChars: number,
  responseChars: number,
  imagesSent: number,
  latencyMs: number,
  ok: boolean,
  error?: string
) {
  db.prepare(
    `INSERT INTO model_calls (id, query_id, stage, provider, model, prompt_chars, response_chars, images_sent, latency_ms, ok, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    randomUUID(),
    queryId,
    stage,
    provider,
    model,
    promptChars,
    responseChars,
    imagesSent,
    latencyMs,
    ok ? 1 : 0,
    error ?? null,
    new Date().toISOString()
  );
}

function logImage(queryId: string, captureId: string, url: string, bytes: number) {
  db.prepare(
    `INSERT INTO images_used (id, query_id, capture_id, url, bytes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(randomUUID(), queryId, captureId, url, bytes, new Date().toISOString());
}

function parseJsonLoose<T>(text: string): T | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const start = raw.search(/[[{]/);
  if (start === -1) return null;
  const candidate = raw.slice(start);
  try {
    return JSON.parse(candidate) as T;
  } catch {
    // trim trailing prose after the JSON object
    for (let end = candidate.length; end > 1; end--) {
      try {
        return JSON.parse(candidate.slice(0, end)) as T;
      } catch {
        /* keep trimming */
      }
    }
    return null;
  }
}

export async function runAnalysisPipeline(
  query: StoredQuery,
  left: Capture,
  right: Capture,
  emit: (event: StreamEvent) => void,
  origin: string = process.env.TERRALENS_PUBLIC_ORIGIN || ""
): Promise<AnalysisResult> {
  const cfg = aiConfig();

  // --- evidence tiles (also logged as images used) ---
  const tileProxyBase = origin.replace(/\/$/, "");
  const [leftTiles, rightTiles] = await Promise.all([
    fetchEvidenceTiles(left, query.bbox, tileProxyBase),
    fetchEvidenceTiles(right, query.bbox, tileProxyBase),
  ]);

  const tileUrlForEvidence = (c: Capture): string | null => {
    if (!c.tileTemplate) return null;
    const [w, s, e, n] = query.bbox;
    const x = lonToTileX((w + e) / 2, TILE_Z);
    const y = latToTileY((s + n) / 2, TILE_Z);
    return absoluteTileUrl(c.tileTemplate, TILE_Z, x, y);
  };
  const evidence: EvidenceImage[] = [
    {
      captureId: left.id,
      dateLabel: dateLabel(left.datetime),
      tileUrl: `${origin}${tileUrlForEvidence(left) ?? ""}`,
    },
    {
      captureId: right.id,
      dateLabel: dateLabel(right.datetime),
      tileUrl: `${origin}${tileUrlForEvidence(right) ?? ""}`,
    },
  ];

  const captureFacts = (c: Capture) =>
    `- ${c.id} captured ${c.datetime} (${c.sourceLabel}, cloud ${c.cloudCover != null ? `${c.cloudCover.toFixed(1)}%` : "unknown"})`;

  // --- stage 1: planner ---
  const planPrompt = `ANALYSIS PLAN request.

User question: "${query.question || "(no question supplied — analyse visible change)"}"
Place: ${query.placeResolved}
BBox: [${query.bbox.join(", ")}]
Available captures:
${captureFacts(left)}
${captureFacts(right)}

Imagery constraints: Sentinel-2 is 10 m/px, Landsat 30 m/px; revisit ~5 days (S2) / ~16 days (Landsat); clouds can obscure captures.

Produce an analysis plan as STRICT JSON:
{
  "compareDates": ["<ISO date A>", "<ISO date B>"],
  "lookFor": ["what to look for, e.g. buildings, vehicles, ships, construction"],
  "measurements": ["what measurements matter, e.g. area estimates, counts"],
  "rationale": "one sentence why this plan fits the question"
}`;

  let plan: AnalysisPlan;
  const t0 = Date.now();
  try {
    const r = await complete({
      system:
        "You are a satellite imagery analyst planner. Output STRICT JSON only, no prose.",
      prompt: planPrompt,
      maxTokens: 600,
    });
    logModelCall(query.id, "planner", r.provider, r.model, planPrompt.length, r.text.length, 0, Date.now() - t0, true);
    const parsed = parseJsonLoose<AnalysisPlan>(r.text);
    plan =
      parsed && Array.isArray(parsed.lookFor)
        ? {
            compareDates: parsed.compareDates ?? [dateLabel(left.datetime), dateLabel(right.datetime)],
            lookFor: parsed.lookFor,
            measurements: parsed.measurements ?? [],
            rationale: parsed.rationale ?? "",
          }
        : fallbackPlan(left, right);
  } catch (err) {
    logModelCall(query.id, "planner", cfg.provider, cfg.model, planPrompt.length, 0, 0, Date.now() - t0, false, String(err).slice(0, 400));
    plan = fallbackPlan(left, right);
  }
  // mock placeholders -> real dates
  plan.compareDates = plan.compareDates.map((d) =>
    d === "__LEFT__" ? dateLabel(left.datetime) : d === "__RIGHT__" ? dateLabel(right.datetime) : d
  );
  emit({ stage: "plan", plan, evidence });

  // --- stage 2: imagery analysis (vision) ---
  const obsPrompt = `OBSERVATIONS request.

User question: "${query.question || "(analyse visible change)"}"
Place: ${query.placeResolved}
Plan: compare ${plan.compareDates.join(" vs ")}. Look for: ${plan.lookFor.join("; ")}. Measure: ${plan.measurements.join("; ") || "anything notable"}.

Attached: ${leftTiles.length} true-colour tiles captured ${left.datetime} and ${rightTiles.length} tiles captured ${right.datetime} (same zoom, same area).

HARD RULES:
- Only report what is genuinely visible at 10 m/px (a car, a person, or a small building is NOT reliably visible).
- If you cannot tell, say so.
- Cite the capture date for every observation.

Return STRICT JSON:
{
  "changed": ["observed changes, each citing its capture date"],
  "measurements": ["measured observations with units, or []"],
  "confidence": "one honest sentence about how confident this is and why"
}`;

  const images = [...rightTiles, ...leftTiles]; // "after" first, "before" second
  let observations: AnalysisObservations;
  const t1 = Date.now();
  try {
    const r = await complete({
      system:
        "You are a satellite imagery change analyst. Be honest about resolution limits. Output STRICT JSON only.",
      prompt: obsPrompt,
      images,
      maxTokens: 900,
    });
    logModelCall(query.id, "analyzer", r.provider, r.model, obsPrompt.length, r.text.length, images.length, Date.now() - t1, true);
    const parsed = parseJsonLoose<AnalysisObservations>(r.text);
    observations =
      parsed && Array.isArray(parsed.changed)
        ? { changed: parsed.changed, measurements: parsed.measurements ?? [], confidence: parsed.confidence ?? "" }
        : mockObservations(images.length);
  } catch (err) {
    logModelCall(query.id, "analyzer", cfg.provider, cfg.model, obsPrompt.length, 0, images.length, Date.now() - t1, false, String(err).slice(0, 400));
    observations = mockObservations(images.length);
  }
  emit({ stage: "observations", observations });

  // --- stage 3: answer composer (streams sentence by sentence) ---
  const composePrompt = `ANSWER request.

User question: "${query.question || "(analyse visible change)"}"
Place: ${query.placeResolved}
Plan: ${plan.rationale || plan.compareDates.join(" vs ")}
Observations (JSON): ${JSON.stringify(observations)}
Evidence: capture A = ${dateLabel(left.datetime)} (${left.sourceLabel}), capture B = ${dateLabel(right.datetime)} (${right.sourceLabel}).

Write the final answer in Markdown with EXACTLY this structure:
VERDICT: <one short sentence answering the question, hedged appropriately>
- <evidence bullet, each citing its capture date>
- <evidence bullet>
CONFIDENCE: <one sentence>
HOW I CHECKED: <imagery source + capture dates + renderer + analyst model>

Rules: every factual claim must cite its capture date; never imply the analysis is newer than the imagery; keep it under 180 words; do not invent observations that are not in the observations JSON.`;

  let answerMd = "";
  const t2 = Date.now();
  try {
    const r = await complete({
      system:
        "You are TerraLens's answer composer: rigorous, concise, always dating claims to the satellite capture, never overclaiming.",
      prompt: composePrompt,
      maxTokens: 800,
    });
    logModelCall(query.id, "composer", r.provider, r.model, composePrompt.length, r.text.length, 0, Date.now() - t2, true);
    answerMd = r.text;
  } catch (err) {
    logModelCall(query.id, "composer", cfg.provider, cfg.model, composePrompt.length, 0, 0, Date.now() - t2, false, String(err).slice(0, 400));
    answerMd = fallbackAnswer(left, right, observations, cfg);
  }

  // stream the composed answer to the client sentence-by-sentence
  const sentences = answerMd.match(/[^.!?\n]+[.!?]?\n*/g) ?? [answerMd];
  for (const s of sentences) {
    emit({ stage: "answer", delta: s });
    await new Promise((res) => setTimeout(res, 40));
  }

  const verdict =
    answerMd.match(/^VERDICT:\s*(.+)$/m)?.[1] ?? "See observations below.";
  const confidence =
    observations.confidence ||
    (answerMd.match(/^CONFIDENCE:\s*(.+)$/m)?.[1] ?? "Unknown confidence.");
  const methodLine =
    answerMd.match(/^HOW I CHECKED:\s*([\s\S]+)$/m)?.[1] ??
    `Imagery: ${left.sourceLabel} + ${right.sourceLabel} via earth-search STAC (AWS Open Data), captures ${dateLabel(left.datetime)} and ${dateLabel(right.datetime)} (UTC), tiles rendered by TiTiler, analysed by ${cfg.model}.`;

  const result: AnalysisResult = {
    plan,
    observations,
    verdict,
    answerMd,
    confidence,
    provider: cfg.provider,
    model: cfg.model,
    methodLine,
    evidence,
  };

  // persist the analysis + evidence images for auditability
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT OR REPLACE INTO analyses (query_id, plan_json, observations_json, verdict, answer_md, confidence, provider, model, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      query.id,
      JSON.stringify(plan),
      JSON.stringify(observations),
      verdict,
      answerMd,
      confidence,
      cfg.provider,
      cfg.model,
      new Date().toISOString()
    );
    for (const ev of evidence) {
      if (ev.tileUrl) logImage(query.id, ev.captureId, ev.tileUrl, 0);
    }
  });
  tx();

  emit({ stage: "done", result: { ...result, answerMd } });
  return result;
}

function fallbackPlan(left: Capture, right: Capture): AnalysisPlan {
  return {
    compareDates: [dateLabel(right.datetime), dateLabel(left.datetime)],
    lookFor: [
      "new buildings or building footprints",
      "construction activity (excavation, staging areas, cranes)",
      "ground disturbance or land clearing",
    ],
    measurements: [
      "approximate area of disturbed ground (hectares, coarse estimate at 10 m/px)",
    ],
    rationale: "Compare the two most recent cloud-free captures available.",
  };
}

function mockObservations(imageCount: number): AnalysisObservations {
  return {
    changed: [
      `MOCK MODE — no AI key configured, so no model actually looked at the ${imageCount} rendered images.`,
    ],
    measurements: [],
    confidence:
      "none — this is a mock response. Set GEMINI_API_KEY or OPENAI_API_KEY in .env to enable real image analysis.",
  };
}

function fallbackAnswer(
  left: Capture,
  right: Capture,
  observations: AnalysisObservations,
  cfg: { provider: string; model: string }
): string {
  const lines = [
    `VERDICT: Model call failed; showing pipeline diagnostics only.`,
    ...observations.changed.slice(0, 4).map((c) => `- ${c}`),
    `CONFIDENCE: ${observations.confidence}`,
    `HOW I CHECKED: ${left.sourceLabel} / ${right.sourceLabel} via earth-search STAC, captures ${dateLabel(left.datetime)} and ${dateLabel(right.datetime)} (UTC); tiles via TiTiler; analyst: ${cfg.model}.`,
  ];
  return lines.join("\n");
}

/** Load a previously persisted analysis for a query. */
export function getStoredAnalysis(
  queryId: string
): (AnalysisResult & { createdAt: string }) | null {
  const row = db
    .prepare("SELECT * FROM analyses WHERE query_id = ?")
    .get(queryId) as
    | {
        query_id: string;
        plan_json: string;
        observations_json: string;
        verdict: string;
        answer_md: string;
        confidence: string;
        provider: string;
        model: string;
        created_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    plan: JSON.parse(row.plan_json),
    observations: JSON.parse(row.observations_json),
    verdict: row.verdict,
    answerMd: row.answer_md,
    confidence: row.confidence,
    provider: row.provider as ProviderName,
    model: row.model,
    methodLine: "",
    evidence: [],
    createdAt: row.created_at,
  };
}
