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
        <h3 className="text-base font-semibold text-[#141418]">Entry time slots</h3>
        <p className="mt-0.5 text-xs text-[#7c7885]">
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
                  ? 'border-[#111115] bg-[#faf7f4] shadow-[inset_0_0_0_1px_#111115]'
                  : 'border-black/10 bg-white hover:border-black/30'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-[#141418]">{item.label}</span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    item.started
                      ? 'border-[#e0dbe8] bg-[#efecef] text-[#6b6178]'
                      : sold
                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                        : item.remaining <= 5
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {item.started ? 'Started' : sold ? 'Sold out' : `${item.remaining} left`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#7c7885]">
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
