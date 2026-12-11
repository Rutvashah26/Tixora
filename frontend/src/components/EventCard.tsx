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

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900/80 to-slate-900/40 p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/10">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-400/20">
          {categoryLabel(event.category)}
        </span>
        <span className="text-xs text-slate-500">{event.code}</span>
      </div>

      <h3 className="text-lg font-semibold text-white">{event.name}</h3>
      <p className="mt-1 text-sm text-slate-400">{event.venue}</p>
      <p className="mt-3 text-sm text-slate-300">{formatDateTime(event.dateTime)}</p>

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-800 pt-4">
        <div>
          <p className="text-xl font-bold text-white">{formatMoney(event.ticketPrice)}</p>
          <p className={`text-xs ${soldOut ? 'text-rose-300' : 'text-slate-400'}`}>
            {soldOut ? 'No seats left' : `${event.seatsAvailable} seats left`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onBook(event)}
          disabled={disabled}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition group-hover:bg-indigo-400 hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 disabled:shadow-none"
        >
          {label}
        </button>
      </div>
    </article>
  )
}
