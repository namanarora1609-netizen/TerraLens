import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { listTracks } from "@/lib/tracks";
import { ensureSeed } from "@/lib/seed";
import TrackCreateForm from "@/components/TrackCreateForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Track — TerraLens" };

export default async function TrackPage() {
  await ensureSeed();
  const user = await getCurrentUser();
  const tracks = listTracks(user?.id ?? null);

  return (
    <div className="mx-auto max-w-4xl pt-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-3xl font-bold text-white">Track mode</h1>
        <span className="text-xs uppercase tracking-widest text-white/30">
          {tracks.length} tracked {tracks.length === 1 ? "asset" : "assets"}
        </span>
      </div>
      <p className="mt-2 max-w-2xl text-white/60">
        Save an asset — a port, a factory, an AI data centre — plus a standing question. TerraLens
        re-checks it each time new imagery lands and appends a dated reading to its timeline.
      </p>

      <div className="mt-6">
        <TrackCreateForm signedIn={Boolean(user)} />
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {tracks.map((t) => (
          <Link
            key={t.id}
            href={`/track/${t.id}`}
            className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-cyan-400/40"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-white group-hover:text-cyan-200">{t.name}</h2>
              {t.isDemo && (
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase tracking-widest text-white/40">
                  demo
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-white/50">{t.placeResolved}</p>
            <p className="mt-2 text-sm italic text-white/60">“{t.standingQuestion}”</p>
            <div className="mt-3 flex gap-3 text-xs text-white/40">
              <span>every {t.cadenceDays}d</span>
              <span>·</span>
              <span>{t.readingCount} readings</span>
              <span>·</span>
              <span>latest {t.latestReading ? new Date(t.latestReading).toISOString().slice(0, 10) : "—"}</span>
            </div>
          </Link>
        ))}
      </div>

      {tracks.length === 0 && (
        <p className="mt-8 text-sm text-white/40">
          No tracks yet — demo tracks are being seeded, or create your own above.
        </p>
      )}
    </div>
  );
}
