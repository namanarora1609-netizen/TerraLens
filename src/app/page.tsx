import Link from "next/link";
import QuestionBox from "@/components/QuestionBox";
import { listQueries } from "@/lib/queries";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    icon: "📍",
    title: "Geocode any place",
    body: "Type a question and a place. Nominatim resolves it to coordinates and a bounding box.",
  },
  {
    icon: "🛰️",
    title: "Free imagery, no signup",
    body: "Sentinel-2 at 10 m (revisit ~5 days) and Landsat at 30 m (~16 days), discovered via the AWS Open Data STAC API.",
  },
  {
    icon: "🗓️",
    title: "Two dates, side by side",
    body: "The two most recent cloud-free captures render as zoomable map tiles, each stamped with its capture date.",
  },
];

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function HomePage() {
  const recent = listQueries(6);

  return (
    <div className="flex flex-col gap-14 pt-10">
      <section className="flex flex-col items-center gap-8 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-cyan-400/70">
          AI satellite intelligence · powered by free open imagery
        </p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
          Ask what&apos;s changing,{" "}
          <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
            and why it matters.
          </span>
        </h1>
        <p className="max-w-xl text-white/60">
          TerraLens looks at the same patch of Earth on two dates and shows you
          the latest free satellite captures — dated, zoomable, honest.
        </p>
        <QuestionBox />
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((s) => (
          <div
            key={s.title}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
          >
            <div className="text-2xl">{s.icon}</div>
            <h2 className="mt-3 font-semibold text-white">{s.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-white/55">{s.body}</p>
          </div>
        ))}
      </section>

      {recent.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
            Recent lookups
          </h2>
          <ul className="mt-4 grid gap-2">
            {recent.map((q) => (
              <li key={q.id}>
                <Link
                  href={`/query/${q.id}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 transition hover:border-cyan-400/30 hover:bg-cyan-400/5"
                >
                  <span className="text-sm text-white/85">
                    {q.question || q.placeQuery}
                    <span className="ml-2 text-xs text-white/40">
                      @ {q.placeResolved}
                    </span>
                  </span>
                  <span className="text-xs text-white/40">
                    {q.captureCount} captures · latest {formatDate(q.latestCapture)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
