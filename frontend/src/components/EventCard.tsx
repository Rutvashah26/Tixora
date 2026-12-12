import { hasStarted, isSoldOut, formatDateTime, formatMoney, categoryLabel } from '../lib/format'
import type { EventItem } from '../api/types'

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
  const label = started ? 'Event started' : soldOut ? 'Sold out' : 'Book tickets'
  const lowSeats = !soldOut && event.seatsAvailable < 20

  return (
    <article className="tixora-glass-card group flex h-full flex-col rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full border border-[#FAFFB2]/35 bg-[#FAFFB2]/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#FAFFB2]">
          {categoryLabel(event.category)}
        </span>
        <span className="font-mono text-xs uppercase tracking-wider text-[#6CE7DD]/80">
          {event.code}
        </span>
      </div>

      <h3 className="text-lg font-bold text-white">{event.name}</h3>
      <p className="mt-1 text-sm text-[#C7E6E4]">{event.venue}</p>
      <p className="mt-3 text-sm text-[#A9F5EE]">{formatDateTime(event.dateTime)}</p>

      <div className="mt-auto pt-4">
        <div className="my-4 border-t border-dashed border-white/15" />
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xl font-bold tabular-nums text-[#FAFFB2]">
              {formatMoney(event.ticketPrice)}
            </p>
            <p className={`text-xs ${soldOut ? 'text-rose-300' : lowSeats ? 'text-amber-300' : 'text-slate-400'}`}>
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
            className="tixora-cta-btn rounded-xl px-4 py-2 text-sm font-bold"
          >
            {label}
          </button>
        </div>
      </div>
    </article>
  )
}
