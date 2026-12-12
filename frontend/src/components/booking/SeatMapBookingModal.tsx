import { useState } from 'react'
import { Armchair } from 'lucide-react'
import BookingActions from './BookingActions'
import TicketStepper from './TicketStepper'
import { seatShortLabel, seatTemplateFor, type SeatRow } from '../../lib/seatTemplates'
import type { BookingMetadata, EventAvailability, EventItem } from '../../api/types'

interface SeatMapBookingModalProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

function groups(row: SeatRow): string[][] {
  let index = 0
  return row.widths.map((width) => {
    const seats = row.seats.slice(index, index + width)
    index += width
    return seats
  })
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
        <h3 className="text-base font-semibold text-white">{template.title}</h3>
        <p className="mt-0.5 text-xs text-slate-500">{template.description}</p>
      </div>

      <TicketStepper value={tickets} max={max} onChange={changeTickets} />

      <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mx-auto w-3/4 rounded-t-[100%] border-t-2 border-cyan-300/60 bg-gradient-to-b from-cyan-400/15 to-transparent py-2 text-center text-[11px] font-semibold uppercase tracking-[0.3em] text-cyan-200">
          {template.stageLabel}
        </div>

        <div className="mt-4 space-y-4">
          {template.sections.map((section) => (
            <section key={section.id}>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {section.label}
                </h4>
                {section.id === 'front-row' && template.crowdWorkZone && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                    Crowd Work Zone
                  </span>
                )}
              </div>

              <div className="mt-2 space-y-1.5">
                {section.rows.map((seatRow) => (
                  <div key={seatRow.id} className="flex items-center gap-2">
                    <span className="w-10 shrink-0 text-right text-[10px] font-mono uppercase text-slate-500">
                      {seatRow.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {groups(seatRow).map((group, groupIndex) => (
                        <div key={groupIndex} className="flex gap-1">
                          {group.map((seat) => {
                            const selected = seats.includes(seat)
                            const isSold = sold.has(seat)
                            const best = seatRow.bestSeats.includes(seat)
                            const full = seats.length >= safeTickets
                            const disabled = isSold || (!selected && full)
                            const tone = selected
                              ? 'border-cyan-300 bg-cyan-400 text-slate-950 shadow shadow-cyan-500/40'
                              : isSold
                                ? 'border-slate-800 bg-slate-800/60 text-slate-600'
                                : best
                                  ? 'border-slate-600 border-t-2 border-t-amber-300 bg-white/5 text-slate-200 hover:border-cyan-400/60'
                                  : 'border-slate-600 bg-white/5 text-slate-300 hover:border-cyan-400/60'
                            return (
                              <button
                                key={seat}
                                type="button"
                                aria-label={`Seat ${seat}`}
                                aria-pressed={selected}
                                title={isSold ? 'Sold' : best ? 'Best view' : seat}
                                disabled={disabled || submitting}
                                onClick={() => toggle(seat)}
                                className={`h-7 w-7 rounded-t-lg border text-[10px] font-semibold tabular-nums transition ${tone} disabled:cursor-not-allowed disabled:opacity-40`}
                              >
                                {seatShortLabel(seat)}
                              </button>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 pt-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <i className="h-3 w-3 rounded-t border border-slate-600 bg-white/5" /> Available
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="h-3 w-3 rounded-t border border-slate-600 border-t-2 border-t-amber-300 bg-white/5" />{' '}
            Best view
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="h-3 w-3 rounded-t border border-cyan-300 bg-cyan-400" /> Selected
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="h-3 w-3 rounded-t border border-slate-800 bg-slate-800" /> Sold
          </span>
        </div>
      </div>

      {seats.length > 0 && (
        <p className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-xs font-medium text-cyan-200">
          <Armchair className="mr-1 inline h-3.5 w-3.5" />
          Selected seats: {seats.join(', ')}
        </p>
      )}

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
