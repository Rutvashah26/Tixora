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
    <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 border-t border-black/8 bg-white/95 px-6 py-3.5 backdrop-blur">
      {hint && <p className="mb-2 text-xs font-medium text-amber-700">{hint}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a8494]">
            Live total
          </p>
          <p className="text-xl font-bold tabular-nums text-[#141418]">{formatMoney(total)}</p>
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
