"use client";

import { useMemo, useRef, useState } from "react";
import type { Capture } from "@/lib/stac";

const TILE_Z = 11;

function lonToTileX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function latToTileY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

function evidenceTileUrl(capture: Capture, bbox: [number, number, number, number]): string | null {
  if (!capture.tileTemplate) return null;
  const [w, s, e, n] = bbox;
  const x = lonToTileX((w + e) / 2, TILE_Z);
  const y = latToTileY((s + n) / 2, TILE_Z);
  return capture.tileTemplate
    .replace("{z}", String(TILE_Z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

function dateLabel(iso: string): string {
  if (!iso) return "date unknown";
  return new Date(iso).toISOString().slice(0, 10);
}

interface PlanShape {
  compareDates?: string[];
  lookFor?: string[];
  measurements?: string[];
  rationale?: string;
}

interface ObsShape {
  changed?: string[];
  measurements?: string[];
  confidence?: string;
}

interface DoneShape {
  verdict?: string;
  answerMd?: string;
  provider?: string;
  model?: string;
}

export default function AnalysisPanel({
  queryId,
  captures,
  leftId,
  rightId,
  bbox,
  stored,
}: {
  queryId: string;
  captures: Capture[];
  leftId: string | null;
  rightId: string | null;
  bbox: [number, number, number, number];
  stored: { answerMd: string; provider: string; model: string; createdAt: string } | null;
}) {
  const [running, setRunning] = useState(false);
  const [plan, setPlan] = useState<PlanShape | null>(null);
  const [observations, setObservations] = useState<ObsShape | null>(null);
  const [answer, setAnswer] = useState("");
  const [done, setDone] = useState<DoneShape | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gate, setGate] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const answerBoxRef = useRef<HTMLDivElement>(null);

  const evidence = useMemo(() => {
    const l =
      captures.find((c) => c.id === leftId) ??
      captures.find((c) => c.id !== rightId) ??
      captures[0];
    const r =
      captures.find((c) => c.id === rightId) ??
      captures.find((c) => c.id !== l?.id) ??
      captures[1];
    const pick = (c: Capture | undefined) =>
      c ? { capture: c, url: evidenceTileUrl(c, bbox), date: dateLabel(c.datetime) } : null;
    return [pick(l), pick(r)].filter(Boolean) as Array<{
      capture: Capture;
      url: string | null;
      date: string;
    }>;
  }, [captures, bbox]);

  async function run() {
    setRunning(true);
    setError(null);
    setPlan(null);
    setObservations(null);
    setAnswer("");
    setDone(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queryId }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
        if (res.status === 401) {
          setGate("Sign in to run the AI analyst — 1,000 free credits/month. /signin");
          setRunning(false);
          return;
        }
        if (res.status === 402) {
          setGate(data?.message ?? "You are out of credits. Upgrade to Pro to keep analysing.");
          setRunning(false);
          return;
        }
        throw new Error(data?.error ?? "analysis failed");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          const event = JSON.parse(payload);
          if (event.stage === "plan") setPlan(event.plan);
          else if (event.stage === "observations") setObservations(event.observations);
          else if (event.stage === "answer") {
            setAnswer((prev) => prev + (event.delta ?? ""));
            answerBoxRef.current?.scrollTo({ top: answerBoxRef.current.scrollHeight });
          } else if (event.stage === "done") setDone(event.result ?? {});
          else if (event.stage === "credits") setBalance(event.balance as number);
          else if (event.stage === "error") setError(event.message ?? "unknown error");
        }
      }
    } catch (err) {
      setError(String(err).slice(0, 300));
    } finally {
      setRunning(false);
    }
  }

  const initial = !running && !answer;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
          AI analyst
        </h2>
        <button
          onClick={run}
          disabled={running}
          className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-400/20 disabled:opacity-40"
        >
          {running ? "Analysing…" : stored && !answer ? "Re-run analysis" : "🔍 Run AI analysis"}
        </button>
      </div>

      {initial && stored && (
        <div className="mt-4">
          <pre className="whitespace-pre-wrap text-sm leading-relaxed text-white/80">{stored.answerMd}</pre>
          <p className="mt-2 text-xs text-white/35">
            analysed {new Date(stored.createdAt).toLocaleString("en-GB")} by {stored.provider}/{stored.model}
          </p>
        </div>
      )}

      {initial && !stored && (
        <p className="mt-3 text-sm text-white/50">
          The AI analyst compares the two selected captures, reports what changed, and dates
          every claim to the satellite capture.
        </p>
      )}

      {plan && (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="text-xs uppercase tracking-widest text-cyan-300/70">Plan</div>
          <p className="mt-1 text-sm text-white/70">{plan.rationale}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(plan.lookFor ?? []).map((l) => (
              <span key={l} className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-white/60">
                {l}
              </span>
            ))}
          </div>
        </div>
      )}

      {observations && (
        <ul className="mt-3 space-y-1 text-sm text-white/70">
          {(observations.changed ?? []).map((c, i) => (
            <li key={i}>• {c}</li>
          ))}
        </ul>
      )}

      {(answer || running) && (
        <div
          ref={answerBoxRef}
          className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-4"
        >
          <pre className="whitespace-pre-wrap text-sm leading-relaxed text-white/85">{answer}</pre>
          {running && <span className="mt-1 inline-block h-4 w-2 animate-pulse bg-cyan-300" />}
        </div>
      )}

      {done?.verdict && (
        <p className="mt-3 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-100">
          ⚖️ {done.verdict} <span className="text-cyan-300/60">({done.provider}/{done.model})</span>
        </p>
      )}

      {evidence.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {evidence.map((ev) => (
            <figure key={ev.capture.id} className="overflow-hidden rounded-xl border border-white/10">
              {ev.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ev.url} alt={`satellite tile ${ev.date}`} className="h-40 w-full object-cover" />
              ) : (
                <div className="flex h-40 items-center justify-center text-xs text-white/40">
                  quicklook only (Landsat)
                </div>
              )}
              <figcaption className="bg-black/40 px-2 py-1.5 text-[11px] text-white/60">
                🗓️ {ev.date} · {ev.capture.sourceLabel}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {gate && (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-sm text-amber-200">
          ⚡ {gate.split(" /signin")[0]}{" "}
          <a href="/signin" className="underline">Sign in</a>
          {" · "}
          <a href="/#pricing" className="underline">Pricing</a>
        </p>
      )}

      {balance !== null && (
        <p className="mt-2 text-xs text-white/40">Credit balance: {balance}</p>
      )}

      {error && (
        <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
    </section>
  );
}
