"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function requestCode() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error ?? "could not send code");
        return;
      }
      setStage("code");
      if (data.devCode) {
        setMsg(`Email delivery not configured — your dev sign-in code is ${data.devCode}`);
      } else {
        setMsg("Check your inbox for the code.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error ?? "invalid code");
        return;
      }
      router.push("/account");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
      <label className="text-xs text-white/50">
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-cyan-400/50 focus:outline-none"
        />
      </label>
      {stage === "email" ? (
        <button
          onClick={requestCode}
          disabled={busy || !email.includes("@")}
          className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-cyan-400 disabled:opacity-40"
        >
          {busy ? "Sending…" : "Send code"}
        </button>
      ) : (
        <>
          <label className="mt-4 block text-xs text-white/50">
            6-digit code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              className="mt-1 w-36 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-lg tracking-widest text-white focus:border-cyan-400/50 focus:outline-none"
            />
          </label>
          <button
            onClick={verify}
            disabled={busy || code.length !== 6}
            className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-cyan-400 disabled:opacity-40"
          >
            {busy ? "Verifying…" : "Sign in"}
          </button>
        </>
      )}
      {msg && <p className="mt-3 text-xs text-amber-300">{msg}</p>}
    </div>
  );
}
