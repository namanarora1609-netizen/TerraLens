export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl pt-6">
      <div className="h-8 w-72 animate-pulse rounded-lg bg-white/10" />
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl bg-white/[0.06]" />
        <div className="h-80 animate-pulse rounded-2xl bg-white/[0.06]" />
      </div>
      <div className="mt-6 h-40 animate-pulse rounded-2xl bg-white/[0.04]" />
    </div>
  );
}
