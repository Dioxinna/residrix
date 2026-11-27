import { PageHeaderSkeleton, Skeleton } from '@/components/ui/Skeleton'

export default function Loading() {
  return (
    <div className="p-8">
      <PageHeaderSkeleton />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="flex items-center justify-between gap-3 mt-4">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
