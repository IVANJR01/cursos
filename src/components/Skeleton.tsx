export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />
}

export function CourseCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-card" aria-hidden>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-4 h-8 w-3/4" />
      <Skeleton className="mt-3 h-16 w-full" />
      <Skeleton className="mt-6 h-12 w-full" />
    </div>
  )
}

export function SettingsSkeleton() {
  return (
    <div className="flex items-center gap-2" aria-hidden>
      <Skeleton className="h-10 w-10" />
      <Skeleton className="h-4 w-36" />
    </div>
  )
}

export function PaymentMethodsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Carregando meios de pagamento">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}
