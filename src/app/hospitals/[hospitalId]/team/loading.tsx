export default function HospitalTeamLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-14 sm:h-16 bg-[#16325c]" />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-pulse">
        <div className="h-16 rounded-2xl bg-white border border-slate-200 max-w-md" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-48 rounded-2xl bg-white border border-slate-200" />
          <div className="h-48 rounded-2xl bg-white border border-slate-200" />
          <div className="h-48 rounded-2xl bg-white border border-slate-200" />
        </div>
      </main>
    </div>
  );
}
