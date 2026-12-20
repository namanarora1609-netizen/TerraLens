"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function QuestionBox() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [place, setPlace] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!place.trim()) {
      setError("Tell me a place first — e.g. Abilene, Texas.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, place }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        setLoading(false);
        return;
      }
      router.push(`/query/${data.id}`);
    } catch {
      setError("Network error — check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-white/[0.03] p-4 shadow-2xl shadow-cyan-500/5 backdrop-blur sm:p-5"
    >
      <label htmlFor="question" className="sr-only">
        Question
      </label>
      <textarea
        id="question"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        rows={2}
        placeholder="Ask what's changing, and why it matters — e.g. “Is construction picking up around the new data centre?”"
        className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-base text-white placeholder:text-white/35 focus:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
      />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="place" className="sr-only">
          Place
        </label>
        <input
          id="place"
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder="📍 Place — e.g. Stargate data centre, Abilene, Texas"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-black transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black" />
              Fetching imagery…
            </>
          ) : (
            <>See it from orbit</>
          )}
        </button>
      </div>
      {error && (
        <p className="mt-3 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
    </form>
  );
}
