export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#ffffff] via-[#eef3f9] to-[#e6dce8] shadow-sm ring-1 ring-black/10 ${className}`}
    >
      <svg viewBox="0 0 24 24" fill="none" className="relative h-[58%] w-[58%] text-[#111115]">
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

export function Brand({ className = 'text-[26px]' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-baseline leading-none tracking-[-0.03em] text-[#111115] ${className}`}
    >
      <span className="font-bold">Tix</span>
      <span className="font-editorial text-[1.1em] font-normal italic">ora</span>
    </span>
  )
}
