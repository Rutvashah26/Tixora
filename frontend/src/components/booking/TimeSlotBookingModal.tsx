import { useState } from 'react'
import BookingActions from './BookingActions'
import TicketStepper from './TicketStepper'
import type { BookingMetadata, EventAvailability, EventItem } from '../../api/types'

interface TimeSlotBookingModalProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

export default function TimeSlotBookingModal({
  event,
  availability,
  submitting,
  onConfirm,
}: TimeSlotBookingModalProps) {
  const [slotId, setSlotId] = useState<string | null>(null)
  const [tickets, setTickets] = useState(1)

  const slot = availability.timeSlots.find((item) => item.id === slotId)
  const max = Math.max(
    1,
    Math.min(
      event.seatsAvailable,
      availability.seatsAvailable,
      slot?.remaining ?? availability.seatsAvailable,
    ),
  )
  const safeTickets = Math.min(tickets, max)

  const pick = (nextId: string, remaining: number) => {
    setSlotId(nextId)
    setTickets((current) => Math.min(current, Math.max(1, remaining)))
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-white">Entry time slots</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Choose when you want to arrive. Slot capacity updates live.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {availability.timeSlots.map((item) => {
          const active = item.id === slotId
          const sold = item.remaining <= 0
          const disabled = item.started || sold
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => pick(item.id, item.remaining)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-cyan-300 bg-cyan-400/10'
                  : 'border-white/10 bg-white/5 hover:border-cyan-400/40'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-white">{item.label}</span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    item.started
                      ? 'bg-slate-700 text-slate-300'
                      : sold
                        ? 'bg-rose-500/15 text-rose-200'
                        : item.remaining <= 5
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  {item.started ? 'Started' : sold ? 'Sold out' : `${item.remaining} left`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Capacity {item.capacity} · {item.remaining} remaining
              </p>
            </button>
          )
        })}
      </div>

      <TicketStepper value={tickets} max={max} onChange={setTickets} />

      <BookingActions
        tickets={safeTickets}
        unitPrice={event.ticketPrice}
        hint={!slot ? 'Choose an entry time slot to continue' : null}
        disabled={!slot}
        submitting={submitting}
        onConfirm={() =>
          onConfirm(safeTickets, {
            template: event.category,
            timeSlot: slot!.id,
          })
        }
      />
    </div>
  )
}
