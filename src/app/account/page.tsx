import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { creditHistory, COSTS } from "@/lib/credits";
import SignOutButton from "@/components/SignOutButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account & credits — TerraLens" };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  const events = creditHistory(user.id);

  return (
    <div className="mx-auto max-w-2xl pt-10">
      <h1 className="text-3xl font-bold text-white">Account</h1>
      <p className="mt-1 text-white/60">{user.email}</p>

      <div className="mt-6 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 p-6">
        <div className="text-xs uppercase tracking-widest text-cyan-300/70">Credit balance</div>
        <div className="mt-1 text-4xl font-bold text-white">⚡ {user.credits}</div>
        <p className="mt-2 text-sm text-cyan-100/80">
          1,000 free credits renew monthly. Costs: AI analysis {COSTS.aiAnalysis} · track create{" "}
          {COSTS.trackCreate} · track re-check {COSTS.trackRecheck}.
        </p>
        {user.credits < 100 && (
          <p className="mt-3 text-sm text-amber-300">
            Running low — Pro adds more headroom (Phase 4 pricing page).
          </p>
        )}
      </div>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-widest text-white/40">
        Credit history
      </h2>
      <div className="mt-3 divide-y divide-white/5 rounded-2xl border border-white/10 bg-white/[0.03]">
        {events.map((e) => (
          <div key={e.createdAt + e.reason} className="flex items-center justify-between px-5 py-3 text-sm">
            <div>
              <span className="text-white/80">{e.reason}</span>
              <span className="ml-3 text-xs text-white/35">
                {new Date(e.createdAt).toISOString().slice(0, 16).replace("T", " ")} UTC
              </span>
            </div>
            <div className="text-right">
              <span className={e.delta >= 0 ? "text-cyan-300" : "text-white/70"}>
                {e.delta >= 0 ? `+${e.delta}` : e.delta}
              </span>
              <span className="ml-3 text-xs text-white/35">bal {e.balanceAfter}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <SignOutButton />
      </div>
    </div>
  );
}
