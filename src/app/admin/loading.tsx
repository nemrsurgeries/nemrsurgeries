export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-slate-200 animate-pulse" />
          <div className="h-4 w-80 rounded bg-slate-200/80 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 h-28 animate-pulse"
            />
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-6 h-80 animate-pulse" />
      </main>
    </div>
  );
}
