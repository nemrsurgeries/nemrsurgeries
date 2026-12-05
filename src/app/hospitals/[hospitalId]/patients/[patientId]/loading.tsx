export default function PatientDetailLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-16 bg-[#16325c]" />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-slate-200 animate-pulse" />
            <div className="h-7 w-64 rounded-lg bg-slate-200 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-24 rounded-xl bg-slate-200 animate-pulse" />
            <div className="h-9 w-28 rounded-xl bg-slate-200 animate-pulse" />
          </div>
        </div>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs"
          >
            <div className="h-5 w-52 rounded bg-slate-200 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              <div className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
