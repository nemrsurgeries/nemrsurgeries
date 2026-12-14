export default function OrScheduleLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-14 sm:h-16 bg-[#16325c]" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-pulse">
        <div className="h-14 rounded-2xl bg-white border border-slate-200 max-w-md" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="h-24 rounded-2xl bg-white border border-slate-200" />
          <div className="h-24 rounded-2xl bg-white border border-slate-200" />
          <div className="h-24 rounded-2xl bg-white border border-slate-200" />
          <div className="h-24 rounded-2xl bg-white border border-slate-200" />
        </div>
        <div className="h-80 rounded-2xl bg-white border border-slate-200" />
      </main>
    </div>
  );
}
