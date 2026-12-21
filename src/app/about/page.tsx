import Link from "next/link";

export const metadata = { title: "About — TerraLens" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl pt-10">
      <h1 className="text-4xl font-bold text-white">About TerraLens</h1>
      <p className="mt-4 leading-relaxed text-white/70">
        TerraLens is satellite intelligence for everyone. Type a plain-English question about a place — a port,
        a factory, an AI data centre — and TerraLens pulls the latest free satellite imagery, compares captures,
        and answers with dated evidence. Inspired conceptually by the emerging AI-EO category; built entirely on
        open data and our own code.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-2xl">🛰️</p>
          <p className="mt-2 text-sm font-semibold text-white">Free imagery, honestly labelled</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60">Sentinel-2 (10 m) and Landsat 9 (30 m) via earth-search STAC + TiTiler. Revisit every ~2–5 days, weather permitting.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-2xl">🧠</p>
          <p className="mt-2 text-sm font-semibold text-white">AI that shows its work</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60">A planner picks the dates, a vision model reads the tiles, a composer writes the verdict — every claim cites its capture date.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-2xl">🔭</p>
          <p className="mt-2 text-sm font-semibold text-white">Tracks that keep watching</p>
          <p className="mt-1 text-xs leading-relaxed text-white/60">Save an asset with a standing question. New imagery triggers a re-check and appends a dated reading to the timeline.</p>
        </div>
      </div>
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm leading-relaxed text-white/60">
        <p><strong className="text-white/85">Honest limits.</strong> 10 m pixels cannot see people or plates. Cloud cover hides ground. Mock analyst mode (no API key set) never fabricates observations. Readings are analysis of pixels, not ground truth. Full detail at <Link href="/methodology" className="text-cyan-300 underline">/methodology</Link>.</p>
      </div>
      <p className="mt-6 text-sm text-white/50">
        Built by Naman · MIT licensed · <Link href="https://github.com/namanarora1609-netizen/TerraLens" className="text-cyan-300 underline">source on GitHub</Link>
      </p>
    </div>
  );
}
