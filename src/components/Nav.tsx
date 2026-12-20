import Link from "next/link";

export default function Nav() {
  return (
    <header className="border-b border-white/5 bg-black/20 backdrop-blur">
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2">
          <span className="text-lg" aria-hidden>
            🛰️
          </span>
          <span className="font-semibold tracking-tight text-white">
            Terra<span className="text-cyan-400">Lens</span>
          </span>
          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase tracking-widest text-white/50">
            phase 1
          </span>
        </Link>
        <div className="flex items-center gap-5 text-sm">
          <Link
            href="/"
            className="text-white/80 transition hover:text-cyan-300"
          >
            Query
          </Link>
          <Link
            href="/track"
            className="flex items-center gap-1.5 text-white/50 transition hover:text-white/80"
          >
            Track
            <span className="rounded-full border border-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-white/40">
              soon
            </span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
