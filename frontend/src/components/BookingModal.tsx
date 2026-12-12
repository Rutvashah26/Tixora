import { useEffect, useState } from 'react'
import Modal from './Modal'
import { formatMoney } from '../lib/format'
import type { EventItem } from '../api/types'

interface BookingModalProps {
  event: EventItem | null
  submitting: boolean
  onClose: () => void
  onConfirm: (tickets: number) => void
}

export default function BookingModal({
  event,
  submitting,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const [count, setCount] = useState('1')

  useEffect(() => {
    if (event) setCount('1')
  }, [event])

  if (!event) return null

  const max = event.seatsAvailable
  const parsed = Number.parseInt(count, 10)
  const valid = count !== '' && Number.isInteger(parsed) && parsed >= 1 && parsed <= max
  const tickets = valid ? parsed : 0
  const total = event.ticketPrice * tickets
  const lowSeats = max > 0 && max < 20

  const clampTo = (value: number) =>
    setCount(String(Math.min(Math.max(Math.trunc(value), 1), max)))

  const change = (raw: string) => {
    if (/^\d*$/.test(raw)) setCount(raw)
  }

  const settle = () => {
    if (count === '') {
      setCount('1')
      return
    }
    const value = Number.parseInt(count, 10)
    clampTo(Number.isFinite(value) ? value : 1)
  }

  const hint =
    count === ''
      ? 'Enter a ticket count'
      : parsed < 1
        ? 'Choose at least one ticket'
        : parsed > max
          ? `Only ${max} seat${max === 1 ? '' : 's'} left`
          : null

  return (
    <Modal
      open
      title={`Book ${event.name}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-[#C7E6E4] transition hover:bg-white/15 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || max < 1 || !valid}
            onClick={() => onConfirm(parsed)}
            className="tixora-cta-btn rounded-xl px-4 py-2 text-sm font-bold"
          >
            {submitting ? 'Booking…' : `Confirm · ${formatMoney(total)}`}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#C7E6E4]">
        {formatMoney(event.ticketPrice)} per ticket ·{' '}
        <span className={lowSeats ? 'font-semibold text-amber-300' : undefined}>
          {max} seats available
        </span>
      </p>

      <div>
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            aria-label="Remove one ticket"
            onClick={() => clampTo((valid ? parsed : 1) - 1)}
            disabled={!valid || parsed <= 1}
            className="h-10 w-10 rounded-full border border-white/20 bg-white/10 text-lg font-bold text-white transition hover:bg-white/20 disabled:opacity-40"
          >
            −
          </button>
          <label className="sr-only" htmlFor="ticket-count">
            Number of tickets
          </label>
          <input
            id="ticket-count"
            type="number"
            min={1}
            max={max}
            inputMode="numeric"
            value={count}
            onChange={(input) => change(input.target.value)}
            onFocus={(input) => input.currentTarget.select()}
            onClick={(input) => input.currentTarget.select()}
            onBlur={settle}
            aria-invalid={hint ? true : undefined}
            aria-describedby={hint ? 'ticket-count-hint' : undefined}
            className="w-20 rounded-xl border border-white/15 bg-[#071820]/80 px-3 py-2 text-center text-lg font-semibold text-white [appearance:textfield] focus:border-[#6CE7DD] focus:ring-2 focus:ring-[#6CE7DD]/25 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            aria-label="Add one ticket"
            onClick={() => clampTo((valid ? parsed : 0) + 1)}
            disabled={valid ? parsed >= max : false}
            className="h-10 w-10 rounded-full border border-white/20 bg-white/10 text-lg font-bold text-white transition hover:bg-white/20 disabled:opacity-40"
          >
            +
          </button>
        </div>
        {hint && (
          <p id="ticket-count-hint" className="mt-2 text-center text-xs text-amber-300">
            {hint}
          </p>
        )}
        <p className="mt-2 text-center text-xs text-[#9CC7C4]">
          Type any number, or use − / + to adjust.
        </p>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#071820]/80 px-4 py-3 text-sm">
        <span className="text-[#9CC7C4]">Live total</span>
        <span className="text-lg font-bold tabular-nums text-[#FAFFB2]">{formatMoney(total)}</span>
      </div>
    </Modal>
  )
}
