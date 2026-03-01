"use client";

export function ResultCardSkeleton() {
  return (
    <div className="glass skeleton w-full rounded-2xl px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-[rgba(119,100,71,0.12)]" />
          <div className="h-4 w-36 rounded bg-[rgba(119,100,71,0.1)]" />
        </div>
        <div className="h-4 w-20 rounded bg-[rgba(119,100,71,0.1)]" />
      </div>
      <div className="mt-2 flex gap-2">
        <div className="h-3 w-14 rounded bg-[rgba(119,100,71,0.08)]" />
        <div className="h-3 w-16 rounded bg-[rgba(119,100,71,0.08)]" />
        <div className="h-3 w-20 rounded bg-[rgba(119,100,71,0.08)]" />
      </div>
      <div className="mt-2.5 h-1.5 w-full rounded-full bg-[rgba(119,100,71,0.08)]" />
      <div className="mt-2.5 h-3 w-full rounded bg-[rgba(119,100,71,0.06)]" />
      <div className="mt-1.5 h-3 w-3/4 rounded bg-[rgba(119,100,71,0.06)]" />
    </div>
  );
}

export function PreferenceChipsSkeleton() {
  return (
    <div className="flex flex-wrap gap-2">
      {[80, 96, 72].map((width, index) => (
        <div
          key={index}
          className="skeleton h-7 rounded-full bg-[rgba(119,100,71,0.08)]"
          style={{ width: `${width}px` }}
        />
      ))}
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div className="space-y-4">
      <PreferenceChipsSkeleton />
      <div className="space-y-2">
        <ResultCardSkeleton />
        <ResultCardSkeleton />
        <ResultCardSkeleton />
        <ResultCardSkeleton />
        <ResultCardSkeleton />
      </div>
    </div>
  );
}
