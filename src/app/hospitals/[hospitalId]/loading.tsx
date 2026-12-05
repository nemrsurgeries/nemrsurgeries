export default function HospitalWorkspaceLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-4">
        {/* Minimal Header + Segmented Pill Strip + Add Patient */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="h-7 w-40 rounded-lg bg-slate-200 animate-pulse" />
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-full sm:w-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
            <div className="hidden sm:block h-10 w-32 rounded-xl bg-slate-200 animate-pulse" />
          </div>
        </div>

        {/* Lightweight Search Row */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 h-10 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-10 w-full sm:w-40 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-10 w-20 rounded-xl bg-slate-100 animate-pulse" />
        </div>

        {/* Patient Cards */}
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="h-5 w-40 rounded bg-slate-200 animate-pulse" />
                <div className="h-5 w-14 rounded bg-slate-100 animate-pulse" />
                <div className="h-5 w-20 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="h-4 w-1/2 rounded bg-slate-100 animate-pulse" />
              <div className="flex gap-2">
                <div className="h-6 w-28 rounded-full bg-slate-100 animate-pulse" />
                <div className="h-6 w-24 rounded-full bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
