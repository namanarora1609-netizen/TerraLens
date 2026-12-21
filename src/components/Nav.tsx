import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

export default async function Nav() {
  const user = await getCurrentUser();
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
        </Link>
        <div className="flex items-center gap-4 text-sm sm:gap-5">
          <Link href="/" className="text-white/80 transition hover:text-cyan-300">
            Query
          </Link>
          <Link href="/track" className="text-white/80 transition hover:text-cyan-300">
            Track
          </Link>
          <Link href="/methodology" className="hidden text-white/50 transition hover:text-white/80 sm:inline">
            Methodology
          </Link>
          {user ? (
            <>
              <Link
                href="/account"
                className="flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-200 transition hover:bg-cyan-400/20"
              >
                ⚡ {user.credits} credits
              </Link>
            </>
          ) : (
            <Link
              href="/signin"
              className="rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-cyan-400/40 hover:text-cyan-200"
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
