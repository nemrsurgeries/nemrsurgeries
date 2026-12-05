export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        {/* Minimal Header + Tabs + Add Button */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="h-7 w-44 rounded-lg bg-slate-200 animate-pulse" />
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-full sm:w-56 rounded-xl bg-white border border-slate-200 animate-pulse" />
            <div className="hidden sm:block h-10 w-36 rounded-xl bg-slate-200 animate-pulse" />
          </div>
        </div>

        {/* Hospital / Staff Rows */}
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4 shadow-xs"
            >
              <div className="space-y-2">
                <div className="h-5 w-44 rounded bg-slate-200 animate-pulse" />
                <div className="h-3.5 w-36 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="flex gap-2">
                <div className="h-8 w-28 rounded-lg bg-slate-200 animate-pulse" />
                <div className="h-8 w-20 rounded-lg bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>

        {/* Compact 1-Line Storage Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3.5 flex items-center justify-between shadow-xs">
          <div className="h-4 w-56 rounded bg-slate-100 animate-pulse" />
          <div className="h-4 w-16 rounded bg-slate-100 animate-pulse" />
        </div>
      </main>
    </div>
  );
}
