import type { ReactNode } from 'react'

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="glass-card h-60 animate-pulse overflow-hidden p-5"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-black/8" />
            <div className="h-3 w-16 rounded bg-black/5" />
          </div>
          <div className="mt-5 h-5 w-3/4 rounded bg-black/8" />
          <div className="mt-3 h-3.5 w-1/2 rounded bg-black/5" />
          <div className="mt-2 h-3.5 w-2/3 rounded bg-black/5" />
          <div className="mt-7 flex items-end justify-between border-t border-black/8 pt-4">
            <div className="space-y-2">
              <div className="h-5 w-16 rounded bg-black/8" />
              <div className="h-3 w-24 rounded bg-black/5" />
            </div>
            <div className="h-10 w-28 rounded-2xl bg-black/8" />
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
    <div className="glass-panel border-dashed border-black/15 px-6 py-16 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1ebf5] text-2xl">
        🎭
      </div>
      <p className="mt-4 text-lg font-semibold text-[#141418]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#6c6a75]">{message}</p>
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
      className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          Try again
        </button>
      )}
    </div>
  )
}
