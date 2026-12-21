export const metadata = {
  title: "How we measure — TerraLens",
  description:
    "TerraLens imagery sources, models, and honest limitations: 10 m pixels, revisit gaps, cloud cover.",
};

const section = "rounded-2xl border border-white/10 bg-white/[0.03] p-6";
const h2 = "text-lg font-semibold text-white";
const p = "mt-3 text-sm leading-relaxed text-white/70";

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-3xl pt-10">
      <h1 className="text-3xl font-bold text-white">How we measure</h1>
      <p className="mt-2 text-white/60">
        What TerraLens does, what it looks at, and what it honestly cannot do.
      </p>

      <div className={`${section} mt-8`}>
        <h2 className={h2}>Imagery sources</h2>
        <p className={p}>
          Discovery uses the element84 <strong>earth-search</strong> STAC API over AWS Open Data (no
          account, no key). We render <strong>Sentinel-2 Level-2A</strong> (10 m/px, revisit roughly
          every 5 days) and <strong>Landsat 9/8 Collection 2 Surface Reflectance</strong> (30 m/px,
          revisit roughly every 16 days). Tiles are rendered by the public TiTiler service from the
          Sentinel-2 true-colour COGs; Landsat falls back to its quicklook preview because AWS
          Landsat buckets are requester-pays.
        </p>
      </div>

      <div className={`${section} mt-6`}>
        <h2 className={h2}>Analysis pipeline</h2>
        <p className={p}>
          Each question is turned into a plan by an LLM (which dates to compare, what to look for),
          then before/after tile patches of both captures are sent to a vision model, then an answer
          composer writes the verdict. Set <code>GEMINI_API_KEY</code> or{" "}
          <code>OPENAI_API_KEY</code> to enable real models; without a key an honest mock analyst
          runs and says so. Every model call and every evidence image is logged to the database for
          auditability.
        </p>
      </div>

      <div className={`${section} mt-6`}>
        <h2 className={h2}>Honest limitations</h2>
        <p className={p}>
          <strong>10 m pixels are coarse.</strong> One Sentinel-2 pixel covers roughly a tennis
          court. Cars, people, and small buildings are not reliably visible; large structures, land
          clearing, port activity, and area-scale change are. Landsat (30 m) is coarser still.
        </p>
        <p className={p}>
          <strong>Revisit gaps.</strong> Sentinel-2 revisits every ~5 days per satellite, but
          weather and tasking gaps mean "the latest capture" can be days old. Every reading states
          its exact capture dates.
        </p>
        <p className={p}>
          <strong>Clouds.</strong> We filter captures above ~70% cloud cover, but partial cloud can
          still hide the scene you care about. If the model cannot tell, it says so.
        </p>
        <p className={p}>
          <strong>Dating discipline.</strong> Every claim cites its capture date. Analysis is never
          newer than the imagery it describes.
        </p>
      </div>

      <div className={`${section} mt-6`}>
        <h2 className={h2}>Credits</h2>
        <p className={p}>
          Every account gets 1,000 free credits per month. AI analysis costs 25, creating a track
          costs 10, and a track re-check costs 5. Credits renew monthly and every movement is itemised
          in your account page.
        </p>
      </div>
    
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="text-xl font-semibold text-white">Sources, models & limits (full detail)</h2>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-white/70">
          <div>
            <p className="font-semibold text-white/90">Imagery sources</p>
            <p>Sentinel-2 L2A (10 m, 5-day revisit) and Landsat 9 (30 m, 16-day) from the earth-search STAC API (Element84, AWS Open Data). Tiles rendered with the public TiTiler demo. No paid imagery, no accounts, no API keys for imagery.</p>
          </div>
          <div>
            <p className="font-semibold text-white/90">Models</p>
            <p>Planner + vision analyzer + composer run on Gemini (default) or any OpenAI-compatible endpoint when <code>GEMINI_API_KEY</code>/<code>OPENAI_API_KEY</code> is set. Without a key an honest <em>mock analyst</em> runs: it reports the comparison dates and fetches evidence but never invents observations, and says so in every answer. Every call and image is logged to <code>model_calls</code>/<code>images_used</code> in SQLite for audit.</p>
          </div>
          <div>
            <p className="font-semibold text-white/90">Limits we will not hide</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>10 m pixels: buildings/ships/earthworks visible; people, plates, small changes are not.</li>
              <li>Clouds hide ground; we cap cloud cover in searches but haze can still fool analysis.</li>
              <li>"Latest" imagery is often 2–5+ days old. Every claim cites its capture date — analysis is never presented as newer than the imagery.</li>
              <li>Counts from 10 m tiles are estimates, not censuses.</li>
              <li>Geocoding uses Nominatim; ambiguous place names resolve to a fallback point.</li>
              <li>Rate limits: 30 queries/min, 10 analyses/min, 5 sign-in codes per 10 min, per IP.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
