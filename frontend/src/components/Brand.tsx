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
