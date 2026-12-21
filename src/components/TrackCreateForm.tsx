"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function TrackCreateForm({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [question, setQuestion] = useState("");
  const [cadence, setCadence] = useState(5);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, place, standingQuestion: question, cadenceDays: cadence }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setMsg({ kind: "error", text: "Sign in to create a track (10 credits). Redirecting…" });
        setTimeout(() => router.push("/signin"), 1200);
        return;
      }
      if (res.status === 402) {
        setMsg({ kind: "error", text: "Out of credits — upgrade to Pro to keep tracking." });
        return;
      }
      if (!res.ok) {
        setMsg({ kind: "error", text: data.error ?? "could not create track" });
        return;
      }
      setMsg({ kind: "ok", text: `Track created — 10 credits used.` });
      setOpen(false);
      setName("");
      setPlace("");
      setQuestion("");
      router.push(`/track/${data.track.id}`);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="flex items-center gap-3">
        <button
          onClick={() => (signedIn ? setOpen(true) : router.push("/signin"))}
          className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-400/20"
        >
          + Track a new asset (10 credits)
        </button>
        {!signedIn && <span className="text-xs text-white/40">sign in required</span>}
        {msg?.kind === "error" && <span className="text-xs text-red-300">{msg.text}</span>}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-white/50">
          Asset name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="AI data centre, Abilene"
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/50 focus:outline-none"
          />
        </label>
        <label className="text-xs text-white/50">
          Place
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Abilene, Texas"
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/50 focus:outline-none"
          />
        </label>
        <label className="text-xs text-white/50 sm:col-span-2">
          Standing question
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Is construction progressing?"
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/50 focus:outline-none"
          />
        </label>
        <label className="text-xs text-white/50">
          Re-check cadence (days)
          <input
            type="number"
            min={1}
            max={30}
            value={cadence}
            onChange={(e) => setCadence(Number(e.target.value))}
            className="mt-1 w-28 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white focus:border-cyan-400/50 focus:outline-none"
          />
        </label>
      </div>
      <div className="mt-4 flex gap-3">
        <button
          onClick={submit}
          disabled={busy || !name.trim() || !place.trim()}
          className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-cyan-400 disabled:opacity-40"
        >
          {busy ? "Creating…" : "Create track"}
        </button>
        <button onClick={() => setOpen(false)} className="text-sm text-white/50 hover:text-white/80">
          Cancel
        </button>
      </div>
      {msg && (
        <p className={`mt-2 text-xs ${msg.kind === "error" ? "text-red-300" : "text-cyan-300"}`}>{msg.text}</p>
      )}
    </div>
  );
}
