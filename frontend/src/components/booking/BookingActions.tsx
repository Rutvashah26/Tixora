import { Ticket } from 'lucide-react'
import { formatMoney } from '../../lib/format'

interface BookingActionsProps {
  tickets: number
  unitPrice: number
  hint?: string | null
  disabled?: boolean
  submitting: boolean
  onConfirm: () => void
}

export default function BookingActions({
  tickets,
  unitPrice,
  hint,
  disabled = false,
  submitting,
  onConfirm,
}: BookingActionsProps) {
  const total = tickets * unitPrice

  return (
    <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 border-t border-white/10 bg-slate-950/95 px-5 py-3 backdrop-blur">
      {hint && <p className="mb-2 text-xs font-medium text-amber-300">{hint}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-slate-500">Live total</p>
          <p className="text-lg font-bold tabular-nums text-cyan-300">{formatMoney(total)}</p>
        </div>
        <button
          type="button"
          disabled={disabled || submitting}
          onClick={onConfirm}
          className="btn-primary"
        >
          <Ticket className="h-4 w-4" />
          {submitting ? 'Booking…' : `Confirm · ${formatMoney(total)}`}
        </button>
      </div>
    </div>
  )
}
