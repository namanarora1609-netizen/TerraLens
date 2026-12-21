import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { Reading } from "@/lib/tracks";

export const dynamic = "force-dynamic";

interface GuideRow {
  id: string;
  name: string;
  slug: string;
  place_resolved: string;
  standing_question: string;
}

const GUIDES: Array<{ slug: string; title: string; blurb: string }> = [
  {
    slug: "ai-data-centre-tracker",
    title: "AI data centre tracker: Abilene, Texas from orbit",
    blurb:
      "The Stargate AI data centre campus outside Abilene is one of the most-watched construction sites in the world. TerraLens follows it with free Sentinel-2 imagery — every observation is stamped with the exact capture date.",
  },
  {
    slug: "strait-of-hormuz-guide",
    title: "Strait of Hormuz: watching tanker traffic from space",
    blurb:
      "A fifth of the world's oil passes through the Strait of Hormuz. Sentinel-2 passes every ~5 days; TerraLens compares consecutive captures and reports what visibly changed, with dates.",
  },
  {
    slug: "port-of-singapore-guide",
    title: "Port of Singapore: tracking land reclamation",
    blurb:
      "Singapore keeps growing into the sea. Comparing satellite captures months apart shows reclamation and new port infrastructure — here is what free 10 m imagery can (and cannot) resolve.",
  },
];

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

function readingsForTrack(slug: string): { track: GuideRow; readings: Reading[] } | null {
  const names: Record<string, string> = {
    "ai-data-centre-tracker": "AI data centre, Abilene",
    "strait-of-hormuz-guide": "Strait of Hormuz tanker traffic",
    "port-of-singapore-guide": "Port of Singapore expansion",
  };
  const track = db.prepare(`SELECT id, name, place_resolved, standing_question FROM tracks WHERE name = ?`).get(names[slug] ?? slug) as GuideRow | undefined;
  if (!track) return null;
  const rows = db
    .prepare(`SELECT * FROM readings WHERE track_id = ? ORDER BY created_at DESC LIMIT 5`)
    .all(slug) as Array<Record<string, unknown>>;
  const readings: Reading[] = rows.map((r) => ({
    id: r.id as string,
    trackId: r.track_id as string,
    leftCaptureId: r.left_capture_id as string | null,
    rightCaptureId: r.right_capture_id as string | null,
    verdict: r.verdict as string,
    answerMd: r.answer_md as string,
    confidence: r.confidence as string,
    provider: r.provider as string,
    model: r.model as string,
    evidence: JSON.parse(r.evidence_json as string),
    createdAt: r.created_at as string,
  }));
  return { track, readings };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) notFound();
  const data = readingsForTrack(slug);

  return (
    <div className="mx-auto max-w-3xl pt-10">
      <Link href="/" className="text-sm text-white/50 transition hover:text-cyan-300">← TerraLens</Link>
      <h1 className="mt-4 text-3xl font-bold text-white sm:text-4xl">{guide.title}</h1>
      <p className="mt-4 leading-relaxed text-white/70">{guide.blurb}</p>

      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-lg font-semibold text-white">Latest readings — live from the track</h2>
        {data && data.readings.length > 0 ? (
          <div className="mt-4 space-y-4">
            {data.readings.map((r) => (
              <div key={r.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <p className="text-xs text-white/40">🗓️ reading generated {r.createdAt.slice(0, 10)} · imagery compared {r.leftCaptureId?.slice(-16) ?? ""} vs {r.rightCaptureId?.slice(-16) ?? ""}</p>
                <p className="mt-1.5 text-sm font-medium text-white/90">⚖️ {r.verdict}</p>
                <pre className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-white/60">{r.answerMd}</pre>
              </div>
            ))}
            <p className="text-xs text-white/40">
              Every figure above cites its imagery capture date. Readings are analysis of satellite pixels, not ground truth.
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-white/50">
            First imagery analysis is warming up — check back after the next Sentinel-2 pass (~5 days).
          </p>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold text-white">What free imagery can resolve</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-white/70">
          <li>• <strong className="text-white/90">10 m pixels (Sentinel-2):</strong> buildings, large vehicles, ships, earthworks — not people or number plates.</li>
          <li>• <strong className="text-white/90">Revisit every ~2–5 days:</strong> weather and tasking gaps mean "latest" imagery is often several days old. We never imply otherwise.</li>
          <li>• <strong className="text-white/90">Landsat 9 at 30 m:</strong> coarser but independent — useful as a sanity check.</li>
        </ul>
      </div>

      <div className="mt-10 rounded-2xl border border-cyan-400/30 bg-cyan-400/[0.06] p-6 text-center">
        <p className="text-white/80">Want to ask this place your own question?</p>
        <Link href="/" className="mt-3 inline-block rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-cyan-400">
          Ask TerraLens
        </Link>
      </div>
    </div>
  );
}
