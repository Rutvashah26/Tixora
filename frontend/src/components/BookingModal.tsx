import { useEffect, useState } from 'react'
import { Minus, Plus, Ticket } from 'lucide-react'
import Modal from './Modal'
import SeatPicker from './SeatPicker'
import { formatMoney } from '../lib/format'
import type { BookingMetadata, EventItem } from '../api/types'

interface BookingModalProps {
  event: EventItem | null
  submitting: boolean
  onClose: () => void
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

export default function BookingModal({
  event,
  submitting,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const [count, setCount] = useState('1')
  const [selectedSeats, setSelectedSeats] = useState<string[]>([])

  useEffect(() => {
    if (event) {
      setCount('1')
      setSelectedSeats([])
    }
  }, [event])

  if (!event) return null

  const max = event.seatsAvailable
  const parsed = Number.parseInt(count, 10)
  const valid = count !== '' && Number.isInteger(parsed) && parsed >= 1 && parsed <= max
  const tickets = valid ? parsed : 0
  const total = event.ticketPrice * tickets
  const lowSeats = max > 0 && max < 20
  const seatGap = valid ? parsed - selectedSeats.length : 0
  const partialSeats = valid && selectedSeats.length > 0 && seatGap > 0

  const trimSeats = (limit: number) =>
    setSelectedSeats((current) => current.slice(0, Math.max(0, limit)))

  const clampTo = (value: number) => {
    const next = Math.min(Math.max(Math.trunc(value), 1), max)
    setCount(String(next))
    trimSeats(next)
  }

  const change = (raw: string) => {
    if (!/^\d*$/.test(raw)) return
    setCount(raw)
    const value = Number.parseInt(raw, 10)
    if (Number.isInteger(value) && value >= 1) trimSeats(value)
  }

  const settle = () => {
    if (count === '') {
      setCount('1')
      trimSeats(1)
      return
    }
    const value = Number.parseInt(count, 10)
    clampTo(Number.isFinite(value) ? value : 1)
  }

  const confirm = () => {
    const metadata: BookingMetadata =
      selectedSeats.length > 0
        ? { template: event.category, seats: selectedSeats }
        : { template: event.category }
    onConfirm(parsed, metadata)
  }

  const hint =
    count === ''
      ? 'Enter a ticket count'
      : parsed < 1
        ? 'Choose at least one ticket'
        : parsed > max
          ? `Only ${max} seat${max === 1 ? '' : 's'} left`
          : null

  const describedBy =
    [hint ? 'ticket-count-hint' : null, partialSeats ? 'seat-selection-hint' : null]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <Modal
      open
      title={`Book ${event.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-ghost">
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || max < 1 || !valid || partialSeats}
            onClick={confirm}
            className="btn-primary"
          >
            <Ticket className="h-4 w-4" />
            {submitting ? 'Booking…' : `Confirm · ${formatMoney(total)}`}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-400">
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
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/10 disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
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
            aria-invalid={hint || partialSeats ? true : undefined}
            aria-describedby={describedBy}
            className="field-input w-24 py-2.5 text-center text-lg font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            aria-label="Add one ticket"
            onClick={() => clampTo((valid ? parsed : 0) + 1)}
            disabled={valid ? parsed >= max : false}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/10 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {hint && (
          <p id="ticket-count-hint" className="mt-2 text-center text-xs text-amber-300">
            {hint}
          </p>
        )}
        <p className="mt-2 text-center text-xs text-slate-500">
          Type any number, or use − / + to adjust.
        </p>
      </div>

      <SeatPicker
        category={event.category}
        selected={selectedSeats}
        maxSeats={valid ? parsed : 0}
        disabled={submitting}
        onChange={setSelectedSeats}
      />

      {selectedSeats.length > 0 && (
        <div className="space-y-1 rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2">
          <p className="text-xs font-medium text-cyan-200">
            Selected seats: {selectedSeats.join(', ')}
          </p>
          {partialSeats && (
            <p id="seat-selection-hint" className="text-xs text-amber-300">
              Select {seatGap} more seat{seatGap === 1 ? '' : 's'} or reduce the
              ticket count.
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm">
        <span className="text-slate-400">Live total</span>
        <span className="text-lg font-bold text-cyan-300">{formatMoney(total)}</span>
      </div>
    </Modal>
  )
}
