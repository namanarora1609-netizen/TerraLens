export default function Loading() {
  return (
    <div className="mx-auto max-w-4xl pt-6">
      <div className="h-9 w-80 animate-pulse rounded-lg bg-white/10" />
      <div className="mt-4 h-24 animate-pulse rounded-2xl bg-white/[0.06]" />
      {[0, 1].map((i) => (
        <div key={i} className="mt-6 h-48 animate-pulse rounded-2xl bg-white/[0.04]" />
      ))}
    </div>
  );
}
