export function ResultSkeleton() {
  return (
    <div className="space-y-6 animate-reveal">
      {/* Banner skeleton */}
      <div className="card p-8 border-2 border-line">
        <div className="flex gap-5 items-start">
          <div className="skeleton h-14 w-14 rounded-2xl shrink-0" />
          <div className="flex-1 space-y-3">
            <div className="skeleton h-5 w-28 rounded-full" />
            <div className="skeleton h-8 w-3/4 rounded-lg" />
            <div className="skeleton h-4 w-full rounded-md" />
            <div className="skeleton h-4 w-2/3 rounded-md" />
          </div>
        </div>
      </div>

      {/* Grid of detail skeletons */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-6 space-y-4">
          <div className="skeleton h-6 w-1/3 rounded-md" />
          <div className="skeleton h-16 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
        </div>
        <div className="card p-6 space-y-4">
          <div className="skeleton h-6 w-1/3 rounded-md" />
          <div className="skeleton h-16 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
