export function BrandMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-300 via-cyan-400 to-teal-300 shadow-lg shadow-cyan-500/25 ring-1 ring-white/20 ${className}`}
    >
      <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent" />
      <svg viewBox="0 0 24 24" fill="none" className="relative h-[58%] w-[58%] text-slate-950">
        <path
          d="M4 9.5V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 6.5v11"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="1.5 2.2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

export function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      <span className="text-xl font-bold tracking-tight text-white">
        Tix<span className="text-cyan-300">ora</span>
      </span>
    </span>
  )
}
