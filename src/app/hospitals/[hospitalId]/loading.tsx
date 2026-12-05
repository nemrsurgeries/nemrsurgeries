export default function HospitalWorkspaceLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-56 rounded-lg bg-slate-200 animate-pulse" />
            <div className="h-4 w-72 rounded bg-slate-200/80 animate-pulse" />
          </div>
          <div className="h-10 w-44 rounded-xl bg-slate-200 animate-pulse" />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs"
            >
              <div className="h-3.5 w-24 rounded bg-slate-100 animate-pulse" />
              <div className="h-7 w-14 rounded bg-slate-200 animate-pulse" />
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 h-10 rounded-lg bg-slate-100 animate-pulse" />
          <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
          <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
        </div>

        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="h-5 w-44 rounded bg-slate-200 animate-pulse" />
                <div className="h-5 w-14 rounded bg-slate-100 animate-pulse" />
                <div className="h-5 w-24 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
              <div className="flex gap-2">
                <div className="h-6 w-28 rounded-full bg-slate-100 animate-pulse" />
                <div className="h-6 w-24 rounded-full bg-slate-100 animate-pulse" />
                <div className="h-6 w-20 rounded-full bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
