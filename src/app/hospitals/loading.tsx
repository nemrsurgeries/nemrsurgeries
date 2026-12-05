export default function HospitalsLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-slate-200 animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded bg-slate-200/80 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-xl bg-slate-200 animate-pulse" />
                <div className="h-5 w-20 rounded-full bg-slate-100 animate-pulse" />
              </div>
              <div className="space-y-2">
                <div className="h-5 w-3/4 rounded bg-slate-200 animate-pulse" />
                <div className="h-3.5 w-1/2 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-between">
                <div className="h-3.5 w-32 rounded bg-slate-200 animate-pulse" />
                <div className="h-3.5 w-4 rounded bg-slate-200 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
