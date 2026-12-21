"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RecheckButton({ trackId }: { trackId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/tracks/${trackId}/recheck`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setMsg("Sign in to run a re-check (5 credits).");
        return;
      }
      if (res.status === 402) {
        setMsg(data.message ?? "Out of credits — upgrade to Pro.");
        return;
      }
      if (!res.ok) {
        setMsg(data.error ?? "re-check failed");
        return;
      }
      if (data.status === "no-new-imagery") {
        setMsg(data.message ?? "No new imagery yet.");
        return;
      }
      setMsg(`New reading appended — 5 credits used. Balance: ${data.credits}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-right">
      <button
        onClick={run}
        disabled={busy}
        className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-400/20 disabled:opacity-40"
      >
        {busy ? "Checking for new imagery…" : "🔄 Run re-check now (5 credits)"}
      </button>
      {msg && <p className="mt-2 max-w-xs text-xs text-amber-300">{msg}</p>}
    </div>
  );
}
