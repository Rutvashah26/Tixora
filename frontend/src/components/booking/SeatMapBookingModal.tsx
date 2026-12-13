import { useState } from 'react'
import BookingActions from './BookingActions'
import TicketStepper from './TicketStepper'
import SeatPicker, { SelectedSeatsNote } from './SeatPicker'
import { seatTemplateFor } from '../../lib/seatTemplates'
import type { BookingMetadata, EventAvailability, EventItem } from '../../api/types'

interface SeatMapBookingModalProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

export default function SeatMapBookingModal({
  event,
  availability,
  submitting,
  onConfirm,
}: SeatMapBookingModalProps) {
  const template = seatTemplateFor(event.category)
  const max = Math.max(
    1,
    Math.min(template.maxTickets, event.seatsAvailable, availability.seatsAvailable),
  )
  const [tickets, setTickets] = useState(1)
  const [seats, setSeats] = useState<string[]>([])
  const sold = new Set(availability.soldSeats)
  const safeTickets = Math.min(tickets, max)

  const changeTickets = (next: number) => {
    const clamped = Math.min(Math.max(next, 1), max)
    setTickets(clamped)
    setSeats((current) => current.slice(0, clamped))
  }

  const toggle = (seat: string) => {
    if (sold.has(seat)) return
    setSeats((current) => {
      if (current.includes(seat)) return current.filter((item) => item !== seat)
      if (current.length >= safeTickets) return current
      return [...current, seat]
    })
  }

  const frontRow = seats.some((seat) => seat.startsWith('FRONT-'))
  const frontRowInvalid =
    event.category === 'comedy' && frontRow && (safeTickets % 2 !== 0 || safeTickets > 4)
  const missing = safeTickets - seats.length
  const hint = frontRowInvalid
    ? 'Front-row tables require an even ticket count (2 or 4)'
    : missing > 0
      ? `Select ${missing} more seat${missing === 1 ? '' : 's'}`
      : null

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-[#141418]">{template.title}</h3>
        <p className="mt-0.5 text-xs text-[#7c7885]">{template.description}</p>
      </div>

      <TicketStepper value={tickets} max={max} onChange={changeTickets} />

      <SeatPicker
        template={template}
        soldSeats={availability.soldSeats}
        selectedSeats={seats}
        full={seats.length >= safeTickets}
        submitting={submitting}
        onToggle={toggle}
      />

      <SelectedSeatsNote seats={seats} />

      <BookingActions
        tickets={safeTickets}
        unitPrice={event.ticketPrice}
        hint={hint}
        disabled={seats.length !== safeTickets || frontRowInvalid}
        submitting={submitting}
        onConfirm={() =>
          onConfirm(safeTickets, { template: event.category, seats })
        }
      />
    </div>
  )
}
