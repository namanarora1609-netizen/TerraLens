import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { Reading } from "@/lib/tracks";

export const dynamic = "force-dynamic";

function getReading(id: string): (Reading & { trackName: string; place: string }) | null {
  const row = db
    .prepare(
      `SELECT r.*, t.name AS track_name, t.place_resolved AS place FROM readings r JOIN tracks t ON t.id = r.track_id WHERE r.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: row.id as string,
    trackId: row.track_id as string,
    leftCaptureId: row.left_capture_id as string | null,
    rightCaptureId: row.right_capture_id as string | null,
    verdict: row.verdict as string,
    answerMd: row.answer_md as string,
    confidence: row.confidence as string,
    provider: row.provider as string,
    model: row.model as string,
    evidence: JSON.parse(row.evidence_json as string),
    createdAt: row.created_at as string,
    trackName: row.track_name as string,
    place: row.place_resolved as string,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ readingId: string }> }) {
  const { readingId } = await params;
  const r = getReading(readingId);
  if (!r) return { title: "Reading not found — TerraLens" };
  return {
    title: `${r.trackName}: ${r.verdict} — TerraLens`,
    description: `Satellite reading from ${r.createdAt.slice(0, 10)} — imagery compared ${r.leftCaptureId?.slice(0, 20)} vs ${r.rightCaptureId?.slice(0, 20)}. Every claim dated.`,
  };
}

export default async function SharePage({ params }: { params: Promise<{ readingId: string }> }) {
  const { readingId } = await params;
  const r = getReading(readingId);
  if (!r) notFound();

  return (
    <div className="mx-auto max-w-3xl pt-10">
      <p className="text-xs uppercase tracking-widest text-white/40">Public reading · TerraLens</p>
      <h1 className="mt-3 text-3xl font-bold text-white">{r.trackName}</h1>
      <p className="mt-1 text-white/50">{r.place}</p>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <p className="text-xs text-white/40">🗓️ reading generated {r.createdAt.slice(0, 10)} · analysed by {r.provider}/{r.model}</p>
        <p className="mt-3 rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-sm font-medium text-white/90">⚖️ {r.verdict}</p>
        <pre className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/75">{r.answerMd}</pre>
        {r.evidence.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {r.evidence.map((ev) => (
              <figure key={ev.captureId} className="overflow-hidden rounded-xl border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ev.tileUrl} alt={`satellite evidence ${ev.dateLabel}`} className="h-40 w-full object-cover" />
                <figcaption className="bg-black/40 px-2 py-1.5 text-[11px] text-white/60">🗓️ {ev.dateLabel}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-white/40">
          HOW I CHECKED: free Sentinel-2/Landsat imagery via earth-search STAC + TiTiler. Every claim cites its capture date; analysis is never newer than the imagery.
        </p>
      </div>

      <div className="mt-8 flex gap-3">
        <Link href="/" className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-cyan-400">Ask your own question</Link>
        <Link href={`/track/${r.trackId}`} className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white/70 transition hover:border-cyan-400/40">Full timeline</Link>
      </div>
    </div>
  );
}
