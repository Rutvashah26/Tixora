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
            <div className="h-5 w-20 rounded-full bg-white/10" />
            <div className="h-3 w-16 rounded bg-white/5" />
          </div>
          <div className="mt-5 h-5 w-3/4 rounded bg-white/10" />
          <div className="mt-3 h-3.5 w-1/2 rounded bg-white/5" />
          <div className="mt-2 h-3.5 w-2/3 rounded bg-white/5" />
          <div className="mt-7 flex items-end justify-between border-t border-white/10 pt-4">
            <div className="space-y-2">
              <div className="h-5 w-16 rounded bg-white/10" />
              <div className="h-3 w-24 rounded bg-white/5" />
            </div>
            <div className="h-10 w-28 rounded-xl bg-white/10" />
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
    <div className="glass-panel border-dashed px-6 py-16 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/10 text-2xl">
        🎭
      </div>
      <p className="mt-4 text-lg font-semibold text-white">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">{message}</p>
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
      className="flex flex-col gap-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start rounded-lg border border-rose-300/40 px-3 py-1.5 font-medium transition hover:bg-rose-500/20"
        >
          Try again
        </button>
      )}
    </div>
  )
}
