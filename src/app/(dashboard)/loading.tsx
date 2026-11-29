export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-md bg-muted/60 animate-pulse" />
          <div className="h-4 w-32 rounded-md bg-muted/40 animate-pulse" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-muted/50 animate-pulse" />
      </div>

      {/* KPI cards skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border bg-card p-5 space-y-3"
          >
            <div className="h-4 w-24 rounded bg-muted/50 animate-pulse" />
            <div className="h-7 w-32 rounded bg-muted/60 animate-pulse" />
          </div>
        ))}
      </div>

      {/* Table skeleton */}
      <div className="rounded-xl border bg-card">
        <div className="border-b p-4">
          <div className="h-5 w-40 rounded bg-muted/50 animate-pulse" />
        </div>
        <div className="divide-y">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-4">
              <div className="h-9 w-9 rounded-full bg-muted/50 animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 rounded bg-muted/50 animate-pulse" />
                <div className="h-3 w-28 rounded bg-muted/40 animate-pulse" />
              </div>
              <div className="h-6 w-20 rounded-full bg-muted/40 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
