import { CalendarDays, MapPin, Ticket } from 'lucide-react'
import { hasStarted, isSoldOut, formatDateTime, formatMoney, categoryLabel } from '../lib/format'
import type { EventItem } from '../api/types'

const categoryStyles: Record<string, string> = {
  concert: 'border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-200',
  sports: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200',
  theatre: 'border-amber-400/30 bg-amber-500/10 text-amber-200',
  conference: 'border-sky-400/30 bg-sky-500/10 text-sky-200',
  comedy: 'border-rose-400/30 bg-rose-500/10 text-rose-200',
  festival: 'border-lime-400/30 bg-lime-500/10 text-lime-200',
  exhibition: 'border-violet-400/30 bg-violet-500/10 text-violet-200',
}

export default function EventCard({
  event,
  onBook,
}: {
  event: EventItem
  onBook: (event: EventItem) => void
}) {
  const soldOut = isSoldOut(event.seatsAvailable)
  const started = hasStarted(event.dateTime)
  const disabled = soldOut || started
  const label = started ? 'Event ended' : soldOut ? 'Sold out' : 'Book tickets'
  const lowSeats = !soldOut && event.seatsAvailable < 20

  return (
    <article className="glass-card group flex h-full flex-col overflow-hidden">
      <div className="h-1 w-full bg-gradient-to-r from-cyan-400/80 via-teal-300/60 to-transparent" />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
              categoryStyles[event.category] ?? 'border-white/15 bg-white/5 text-slate-200'
            }`}
          >
            {categoryLabel(event.category)}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
            {event.code}
          </span>
        </div>

        <h3 className="text-lg font-bold leading-snug text-white">{event.name}</h3>

        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex items-center gap-2 text-slate-400">
            <MapPin className="h-4 w-4 shrink-0 text-cyan-300/80" strokeWidth={1.8} />
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <CalendarDays className="h-4 w-4 shrink-0 text-cyan-300/80" strokeWidth={1.8} />
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
        </dl>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-white/10 pt-4">
            <div>
              <p className="text-xl font-bold tabular-nums text-white">
                {formatMoney(event.ticketPrice)}
              </p>
              <p
                className={`mt-0.5 text-xs font-medium ${
                  soldOut ? 'text-rose-300' : lowSeats ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {soldOut
                  ? 'No seats left'
                  : lowSeats
                    ? `Only ${event.seatsAvailable} seats left`
                    : `${event.seatsAvailable} seats left`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onBook(event)}
              disabled={disabled}
              className="btn-primary group-hover:shadow-cyan-400/30"
            >
              <Ticket className="h-4 w-4" />
              {label}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
