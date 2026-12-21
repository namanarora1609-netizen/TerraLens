import Link from "next/link";
import { COSTS, } from "@/lib/credits";
import { FREE_MONTHLY_CREDITS } from "@/lib/auth";

export const metadata = {
  title: "Pricing — TerraLens",
  description: "Free: 1,000 credits a month. Pro: more credits, longer history, priority re-checks.",
};

export default function PricingPage() {
  const stripeReady = Boolean(process.env.STRIPE_SECRET_KEY);
  return (
    <div className="mx-auto max-w-4xl pt-10">
      <h1 className="text-4xl font-bold text-white">Simple pricing, dated honesty</h1>
      <p className="mt-3 max-w-2xl text-white/60">
        Credits pay for real work: imagery lookups, tile renders and model calls.
        Every reading still cites its capture date — on Free and Pro alike.
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-7">
          <p className="text-xs uppercase tracking-widest text-white/40">Free</p>
          <p className="mt-2 text-4xl font-bold text-white">₹0<span className="text-base font-normal text-white/50"> /month</span></p>
          <ul className="mt-6 space-y-2.5 text-sm text-white/70">
            <li>✓ {FREE_MONTHLY_CREDITS.toLocaleString()} credits every month</li>
            <li>✓ Query mode — AI analyst runs ({COSTS.aiAnalysis} credits)</li>
            <li>✓ Track mode ({COSTS.trackCreate} to create, {COSTS.trackRecheck} per re-check)</li>
            <li>✓ Sentinel-2 (10 m) + Landsat 9 (30 m), capture dates on everything</li>
            <li>✓ Public share links with OG cards</li>
          </ul>
          <Link href="/signin" className="mt-7 inline-block rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-cyan-400">
            Start free
          </Link>
        </div>

        <div className="rounded-3xl border border-cyan-400/30 bg-cyan-400/[0.06] p-7">
          <p className="text-xs uppercase tracking-widest text-cyan-300/70">Pro</p>
          <p className="mt-2 text-4xl font-bold text-white">₹1,499<span className="text-base font-normal text-white/50"> /month</span></p>
          <ul className="mt-6 space-y-2.5 text-sm text-white/70">
            <li>✓ 10,000 credits every month</li>
            <li>✓ Higher re-check cadence limits (down to daily)</li>
            <li>✓ Weekly email digest of all your tracks</li>
            <li>✓ Priority imagery queue at peak times</li>
            <li>✓ Export readings as CSV</li>
          </ul>
          {stripeReady ? (
            <a href="/api/billing/checkout" className="mt-7 inline-block rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-cyan-400">
              Upgrade with Stripe
            </a>
          ) : (
            <div className="mt-7 inline-block rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white/50">
              Stripe checkout coming soon — set <code className="text-xs">STRIPE_SECRET_KEY</code> to enable
            </div>
          )}
        </div>
      </div>

      <p className="mt-8 text-xs text-white/40">
        Out of credits? Imagery browsing stays free — the AI analyst, track creation and re-checks pause until next month or upgrade.
      </p>
    </div>
  );
}
