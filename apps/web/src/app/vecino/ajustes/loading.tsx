import { PageHeaderSkeleton, Skeleton } from '@/components/ui/Skeleton'

function SectionSkeleton() {
  return (
    <section>
      <Skeleton className="h-3 w-40 mb-2" />
      <Skeleton className="h-3 w-56 mb-3" />
      <div className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg divide-y divide-[color:var(--glass-border)]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex-1">
              <Skeleton className="h-4 w-36 mb-2" />
              <Skeleton className="h-3 w-56" />
            </div>
            <Skeleton className="h-6 w-11 rounded-full" />
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Loading() {
  return (
    <div className="p-8">
      <PageHeaderSkeleton />
      <div className="max-w-3xl space-y-8">
        <SectionSkeleton />
        <SectionSkeleton />
      </div>
    </div>
  )
}
