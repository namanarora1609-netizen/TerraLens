import Link from "next/link";

export const metadata = { title: "Track — TerraLens" };

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-2xl pt-20 text-center">
      <div className="text-5xl">🔭</div>
      <h1 className="mt-4 text-3xl font-bold text-white">Track mode</h1>
      <p className="mx-auto mt-4 max-w-lg leading-relaxed text-white/60">
        Save an asset — a port, a factory, an AI data centre — plus a standing
        question. TerraLens will re-check it every time new imagery lands and
        append a dated reading to its timeline.
      </p>
      <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] px-5 py-4 text-sm text-white/50">
        Phase 3 of the roadmap. Credits and scheduled re-checks ship with it.
      </div>
      <Link
        href="/"
        className="mt-8 inline-block rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-black transition hover:bg-cyan-400"
      >
        Run a Query instead
      </Link>
    </div>
  );
}
