import { CalendarDays, MapPin, Ticket } from 'lucide-react'
import { hasStarted, isSoldOut, formatDateTime, formatMoney, categoryLabel } from '../lib/format'
import { eventPoster } from '../lib/eventArt'
import type { EventItem } from '../api/types'

const categoryStyles: Record<string, string> = {
  concert: 'bg-[#f4ecfa] text-[#5e347d]',
  sports: 'bg-[#e8f6ef] text-[#1f6243]',
  theatre: 'bg-[#ece9f6] text-[#463b74]',
  conference: 'bg-[#eaf3fc] text-[#1f5182]',
  comedy: 'bg-[#fcebef] text-rose-700',
  festival: 'bg-[#eef6e6] text-[#3d6319]',
  exhibition: 'bg-[#f1edfa] text-[#4b387a]',
}

export default function EventCard({
  event,
  onBook,
}: {
  event: EventItem
  onBook: (event: EventItem) => void
}) {
  const movie = event.category === 'theatre'
  const soldOut = isSoldOut(event.seatsAvailable)
  const started = !movie && hasStarted(event.dateTime)
  const disabled = soldOut || started
  const label = movie
    ? soldOut
      ? 'Sold out'
      : 'Showtimes'
    : started
      ? 'Event ended'
      : soldOut
        ? 'Sold out'
        : 'Book tickets'
  const lowSeats = !soldOut && event.seatsAvailable < 20

  return (
    <article className="glass-card group flex h-full flex-col overflow-hidden">
      {/* Poster sits fully visible (contain) over a blurred, enlarged
          copy of itself, so portrait movie posters are never cropped
          while landscape artwork fills the banner. */}
      <div className="relative h-60 shrink-0 overflow-hidden bg-[#141418]">
        <img
          src={eventPoster(event)}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 h-full w-full scale-150 object-cover opacity-50 blur-xl"
        />
        <img
          src={eventPoster(event)}
          alt=""
          loading="lazy"
          className="relative h-full w-full object-contain"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              categoryStyles[event.category] ?? 'bg-black/5 text-[#3b3844]'
            }`}
          >
            {categoryLabel(event.category)}
          </span>
          <span className="font-mono text-xs uppercase tracking-wider text-[#8f8b99]">
            {event.code}
          </span>
        </div>

        <h3 className="text-lg font-semibold leading-snug text-[#141418]">{event.name}</h3>

        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex items-center gap-2 text-[#5d5a66]">
            <MapPin className="h-4 w-4 shrink-0 text-[#7c7885]" strokeWidth={1.8} />
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2 text-[#5d5a66]">
            <CalendarDays className="h-4 w-4 shrink-0 text-[#7c7885]" strokeWidth={1.8} />
            <dd>
              {movie ? 'Showtimes daily · next 7 days' : formatDateTime(event.dateTime)}
            </dd>
          </div>
        </dl>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-black/8 pt-4">
            <div>
              <p className="text-xl font-bold tabular-nums text-[#141418]">
                {movie ? <span className="text-xs font-medium text-[#7c7885]">from </span> : null}
                {formatMoney(event.ticketPrice)}
              </p>
              <p
                className={`mt-0.5 text-xs font-medium ${
                  soldOut ? 'text-rose-600' : lowSeats ? 'text-amber-700' : 'text-slate-500'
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
              className="btn-primary px-4 py-2.5 text-xs"
            >
              <Ticket className="h-3.5 w-3.5" />
              {label}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
