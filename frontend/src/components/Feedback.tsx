import type { ReactNode } from 'react'

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="tixora-glass-card h-56 animate-pulse rounded-2xl p-5"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-white/15" />
            <div className="h-3 w-16 rounded bg-white/10" />
          </div>
          <div className="mt-4 h-5 w-3/4 rounded bg-white/15" />
          <div className="mt-2 h-3.5 w-1/2 rounded bg-white/10" />
          <div className="mt-4 h-3.5 w-2/3 rounded bg-white/10" />
          <div className="mt-6 flex items-end justify-between border-t border-dashed border-white/15 pt-4">
            <div className="space-y-2">
              <div className="h-5 w-16 rounded bg-white/15" />
              <div className="h-3 w-24 rounded bg-white/10" />
            </div>
            <div className="h-9 w-24 rounded-xl bg-white/15" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string
  message: string
  action?: ReactNode
}) {
  return (
    <div className="tixora-glass-panel rounded-2xl border border-dashed border-white/25 px-6 py-16 text-center">
      <p className="text-lg font-semibold text-white">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#C7E6E4]">{message}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-rose-400/45 bg-[#2A0E16]/90 px-4 py-3 text-sm text-rose-100 backdrop-blur sm:flex-row sm:items-center sm:justify-between"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start rounded-xl border border-rose-300/40 px-3 py-1.5 font-medium transition hover:bg-rose-500/20"
        >
          Try again
        </button>
      )}
    </div>
  )
}
