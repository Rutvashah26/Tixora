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
  const [tickets, setTickets] = useState(1)

  useEffect(() => {
    if (event) setTickets(1)
  }, [event])

  if (!event) return null

  const max = event.seatsAvailable
  const total = event.ticketPrice * tickets
  const setSafe = (value: number) => {
    if (Number.isNaN(value)) return
    setTickets(Math.min(Math.max(Math.trunc(value), 1), max))
  }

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
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || max < 1}
            onClick={() => onConfirm(tickets)}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700"
          >
            {submitting ? 'Booking…' : `Confirm · ${formatMoney(total)}`}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-400">
        {formatMoney(event.ticketPrice)} per ticket · {max} seats available
      </p>

      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Remove one ticket"
          onClick={() => setSafe(tickets - 1)}
          disabled={tickets <= 1}
          className="h-10 w-10 rounded-full border border-slate-700 text-lg font-bold text-white transition hover:bg-slate-800 disabled:opacity-40"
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
          value={tickets}
          onChange={(input) => setSafe(Number(input.target.value))}
          className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-center text-lg font-semibold text-white"
        />
        <button
          type="button"
          aria-label="Add one ticket"
          onClick={() => setSafe(tickets + 1)}
          disabled={tickets >= max}
          className="h-10 w-10 rounded-full border border-slate-700 text-lg font-bold text-white transition hover:bg-slate-800 disabled:opacity-40"
        >
          +
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-slate-950/60 px-4 py-3 text-sm">
        <span className="text-slate-400">Live total</span>
        <span className="text-lg font-bold text-white">{formatMoney(total)}</span>
      </div>
    </Modal>
  )
}
