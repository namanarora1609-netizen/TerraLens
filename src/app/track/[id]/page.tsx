import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrack, listReadings } from "@/lib/tracks";
import RecheckButton from "@/components/RecheckButton";

export const dynamic = "force-dynamic";

export default async function TrackDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const track = getTrack(id);
  if (!track) notFound();
  const readings = listReadings(id);

  return (
    <div className="mx-auto max-w-4xl pt-6">
      <Link href="/track" className="text-sm text-white/50 transition hover:text-cyan-300">
        ← All tracks
      </Link>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-white">{track.name}</h1>
          <p className="mt-1 text-white/50">{track.placeResolved}</p>
        </div>
        <RecheckButton trackId={track.id} />
      </div>
      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm italic text-white/70">“{track.standingQuestion}”</p>
        <div className="mt-2 flex gap-3 text-xs text-white/40">
          <span>re-check every {track.cadenceDays} days</span>
          <span>·</span>
          <span>{readings.length} readings</span>
          <span>·</span>
          <span>last imagery {track.lastCaptureDatetime?.slice(0, 10) ?? "—"}</span>
        </div>
      </div>

      <div className="mt-8 space-y-6">
        {readings.length === 0 && (
          <p className="text-sm text-white/40">
            No readings yet — run a re-check once new imagery is available.
          </p>
        )}
        {readings.map((r, i) => (
          <article key={r.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-200">
                  🗓️ {new Date(r.createdAt).toISOString().slice(0, 10)} {new Date(r.createdAt).toISOString().slice(11, 16)} UTC
                </span>
                {i === 0 && (
                  <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase tracking-widest text-white/40">
                    latest
                  </span>
                )}
              </div>
              <span className="text-xs text-white/35">
                {r.provider}/{r.model}
              </span>
            </div>
            <p className="mt-3 rounded-xl border border-white/10 bg-black/30 px-4 py-2 text-sm font-medium text-white/90">
              ⚖️ {r.verdict}
            </p>
            <pre className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/75">{r.answerMd}</pre>
            {r.evidence.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {r.evidence.map((ev) => (
                  <figure key={ev.captureId} className="overflow-hidden rounded-xl border border-white/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ev.tileUrl}
                      alt={`satellite evidence ${ev.dateLabel}`}
                      className="h-36 w-full object-cover"
                    />
                    <figcaption className="bg-black/40 px-2 py-1.5 text-[11px] text-white/60">
                      🗓️ {ev.dateLabel}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
