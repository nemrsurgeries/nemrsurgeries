export default function PatientDetailLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="h-3.5 w-28 rounded bg-slate-200 animate-pulse" />
            <div className="h-7 w-52 rounded-lg bg-slate-200 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-28 rounded-xl bg-slate-200 animate-pulse" />
            <div className="h-9 w-24 rounded-xl bg-slate-100 animate-pulse" />
          </div>
        </div>

        {/* Section Jump-Nav Pills */}
        <div className="flex items-center gap-2 overflow-hidden">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-8 w-28 rounded-full bg-white border border-slate-200 animate-pulse shrink-0"
            />
          ))}
        </div>

        {/* Form Sections */}
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
          >
            <div className="h-4 w-56 rounded bg-slate-200 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
