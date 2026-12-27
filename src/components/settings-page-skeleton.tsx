import { PageContainer } from '@/components/page-layout'
import { Skeleton } from '@/components/ui/skeleton'

export default function SettingsPageSkeleton() {
  return (
    <PageContainer aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full max-w-sm" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    </PageContainer>
  )
}
