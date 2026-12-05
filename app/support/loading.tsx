export default function SupportLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-pulse py-6">
      <div className="h-28 w-full rounded-2xl bg-white/5" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-36 rounded-2xl bg-white/5" />
        <div className="h-36 rounded-2xl bg-white/5" />
        <div className="h-36 rounded-2xl bg-white/5" />
      </div>
      <div className="h-64 w-full rounded-2xl bg-white/5" />
    </div>
  );
}

