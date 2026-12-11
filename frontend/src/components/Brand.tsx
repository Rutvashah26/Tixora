export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-500/25 ring-1 ring-white/10 ${className}`}
    >
      <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative h-[55%] w-[55%] text-white"
      >
        <path
          d="M4 9.5V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 6.5v11"
          stroke="currentColor"
          strokeWidth="1.4"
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
      <span className="text-lg font-semibold tracking-tight text-white">
        Tix<span className="text-indigo-400">ora</span>
      </span>
    </span>
  )
}
