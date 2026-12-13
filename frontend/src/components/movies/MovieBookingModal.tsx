import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Info, MapPin } from 'lucide-react'
import BookingActions from '../booking/BookingActions'
import TicketStepper from '../booking/TicketStepper'
import SeatPicker, { SelectedSeatsNote } from '../booking/SeatPicker'
import MoviePoster from '../movies/MoviePoster'
import { seatTemplateFor } from '../../lib/seatTemplates'
import { formatMoney } from '../../lib/format'
import { movieMeta } from '../../lib/movieArt'
import type {
  BookingMetadata,
  EventAvailability,
  EventItem,
  MovieShow,
} from '../../api/types'

type Step = 'details' | 'shows' | 'seats'

interface MovieBookingModalProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

function dayPartOf(show: MovieShow): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(show.id.slice(11, 13))
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

const selectClass =
  'rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium text-[#3b3844] shadow-xs outline-none transition hover:border-black/25 focus:border-black/30'

export default function MovieBookingModal({
  event,
  availability,
  submitting,
  onConfirm,
}: MovieBookingModalProps) {
  const meta = movieMeta(event.name)
  const template = seatTemplateFor('theatre')
  const shows = useMemo(() => availability.shows ?? [], [availability.shows])

  const days = useMemo(() => {
    const seen = new Map<string, MovieShow>()
    for (const show of shows) {
      if (!seen.has(show.date)) seen.set(show.date, show)
    }
    return [...seen.values()]
  }, [shows])

  const [step, setStep] = useState<Step>('details')
  const [date, setDate] = useState(days[0]?.date ?? '')
  const [format, setFormat] = useState('all')
  const [dayPart, setDayPart] = useState('all')
  const [showId, setShowId] = useState<string | null>(null)
  const [tickets, setTickets] = useState(1)
  const [seats, setSeats] = useState<string[]>([])

  const show = shows.find((item) => item.id === showId) ?? null
  const formats = [...new Set(shows.map((item) => item.format))]

  const visibleShows = shows
    .filter((item) => item.date === date)
    .filter((item) => format === 'all' || item.format === format)
    .filter((item) => dayPart === 'all' || dayPartOf(item) === dayPart)

  const max = show
    ? Math.max(
        1,
        Math.min(template.maxTickets, availability.seatsAvailable, show.remaining),
      )
    : 1
  const safeTickets = Math.min(tickets, max)
  const sold = show?.soldSeats ?? []

  const pickShow = (selected: MovieShow) => {
    setShowId(selected.id)
    setSeats([])
    setTickets(1)
  }

  const toggleSeat = (seat: string) => {
    if (sold.includes(seat)) return
    setSeats((current) => {
      if (current.includes(seat)) return current.filter((item) => item !== seat)
      if (current.length >= safeTickets) return current
      return [...current, seat]
    })
  }

  const changeTickets = (next: number) => {
    const clamped = Math.min(Math.max(next, 1), max)
    setTickets(clamped)
    setSeats((current) => current.slice(0, clamped))
  }

  const missing = safeTickets - seats.length

  return (
    <div className="space-y-4">
      <ol className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#8a8494]">
        {(['details', 'shows', 'seats'] as Step[]).map((item, index) => {
          const labels = ['Movie', 'Showtime', 'Seats']
          const active = step === item
          return (
            <li key={item} className="flex items-center gap-2">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                  active
                    ? 'bg-[#111115] text-white'
                    : 'border border-black/10 bg-white text-[#8a8494]'
                }`}
              >
                {index + 1}
              </span>
              <span className={active ? 'text-[#141418]' : ''}>{labels[index]}</span>
              {index < 2 && <span className="text-black/20">›</span>}
            </li>
          )
        })}
      </ol>

      {step === 'details' && (
        <div className="grid gap-5 sm:grid-cols-[190px_1fr]">
          <MoviePoster
            title={event.name}
            className="h-64 w-full rounded-2xl shadow-[0_18px_40px_-24px_rgba(30,22,50,0.6)] sm:h-72"
          />
          <div className="flex flex-col">
            <h3 className="text-xl font-semibold leading-tight text-[#141418]">
              {event.name}
            </h3>
            <p className="font-editorial mt-1 text-base italic text-[#6b6178]">
              {meta.tagline}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
              <span className="rounded-full border border-black/10 bg-white px-2 py-0.5 text-[#3b3844]">
                {meta.rating}
              </span>
              <span className="rounded-full border border-black/10 bg-white px-2 py-0.5 text-[#3b3844]">
                {meta.runtime}
              </span>
              {meta.genres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-full bg-[#f1eef7] px-2 py-0.5 text-[#4b387a]"
                >
                  {genre}
                </span>
              ))}
            </div>

            <dl className="mt-4 space-y-1.5 text-sm text-[#5d5a66]">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#8a8494]" />
                <dd>
                  {event.venue} · {meta.language}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#8a8494]" />
                <dd>Showtimes every day for the next seven days</dd>
              </div>
            </dl>

            <div className="mt-auto pt-5">
              <button
                type="button"
                onClick={() => setStep('shows')}
                className="btn-primary"
                disabled={shows.length === 0}
              >
                {shows.length === 0 ? 'No showtimes available' : 'Select showtime'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'shows' && (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {days.map((day) => {
              const active = day.date === date
              const hasShows = shows.some(
                (item) => item.date === day.date && !item.started && item.remaining > 0,
              )
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setDate(day.date)}
                  aria-pressed={active}
                  className={`flex min-w-14 shrink-0 flex-col items-center rounded-xl px-3 py-2 text-center transition ${
                    active
                      ? 'bg-[#111115] text-white shadow-[0_10px_20px_-12px_rgba(17,17,21,0.8)]'
                      : 'border border-black/8 bg-white text-[#4b4654] hover:border-black/20'
                  }`}
                >
                  <span className="text-[9px] font-semibold uppercase tracking-[0.12em] opacity-70">
                    {day.day}
                  </span>
                  <span className="text-lg font-semibold leading-tight">{day.dayNumber}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-[0.12em] opacity-70">
                    {day.month}
                  </span>
                  <span
                    className={`mt-1 h-1 w-1 rounded-full ${
                      hasShows
                        ? active
                          ? 'bg-emerald-300'
                          : 'bg-emerald-500'
                        : 'bg-transparent'
                    }`}
                  />
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Format"
              value={format}
              onChange={(input) => setFormat(input.target.value)}
              className={selectClass}
            >
              <option value="all">All formats</option>
              {formats.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              aria-label="Show time"
              value={dayPart}
              onChange={(input) => setDayPart(input.target.value)}
              className={selectClass}
            >
              <option value="all">Any time</option>
              <option value="morning">Morning (before 12 PM)</option>
              <option value="afternoon">Afternoon (12–5 PM)</option>
              <option value="evening">Evening (after 5 PM)</option>
            </select>
            <span className="ml-auto flex items-center gap-3 text-[10px] font-medium text-[#6b6178]">
              <span className="inline-flex items-center gap-1.5">
                <i className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Fast filling
              </span>
            </span>
          </div>

          <div className="rounded-2xl border border-black/8 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#141418]">{event.venue}</h4>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#7c7885]">
                  <Info className="h-3 w-3" />
                  Cancellation available · {meta.language} · Screen 1
                </p>
              </div>
              <span className="rounded-full bg-[#f4f1ee] px-2 py-0.5 text-[10px] font-medium text-[#6b6178]">
                {visibleShows.length} show{visibleShows.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {visibleShows.map((item) => {
                const unavailable = item.started || item.remaining <= 0
                const selected = item.id === showId
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={unavailable}
                    aria-pressed={selected}
                    onClick={() => pickShow(item)}
                    className={`group relative flex min-w-[116px] flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-[#111115] bg-[#111115] text-white shadow-md'
                        : unavailable
                          ? 'cursor-not-allowed border-black/5 bg-[#faf8f6] text-[#b6b0bd]'
                          : 'border-emerald-300 bg-white text-[#141418] hover:border-[#111115] hover:shadow-sm'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold tabular-nums">
                        {item.time}
                      </span>
                      <i
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          unavailable
                            ? 'bg-[#d6d1da]'
                            : item.fastFilling
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                      />
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-medium ${
                        selected ? 'text-white/70' : 'text-[#7c7885]'
                      }`}
                    >
                      {item.format}
                    </span>
                    <span
                      className={`mt-1 text-[11px] font-semibold ${
                        selected ? 'text-emerald-300' : 'text-[#3b3844]'
                      }`}
                    >
                      {unavailable ? 'Sold out' : formatMoney(item.price)}
                    </span>
                  </button>
                )
              })}
              {visibleShows.length === 0 && (
                <p className="text-xs text-[#7c7885]">
                  No shows match these filters. Try another day or format.
                </p>
              )}
            </div>
          </div>

          {show && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/8 bg-[#f6f2ef] px-3.5 py-2.5 text-xs text-[#3b3844]">
              <span className="font-semibold">
                {show.day} {show.dayNumber} {show.month} · {show.time} · {show.format}
              </span>
              <span>
                {formatMoney(show.price)} per ticket · {show.remaining} seats left
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => setStep('details')} className="btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!show}
              onClick={() => setStep('seats')}
            >
              Select seats
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'seats' && show && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/8 bg-[#f6f2ef] px-3.5 py-2 text-xs text-[#3b3844]">
            <span className="font-semibold">
              {show.day} {show.dayNumber} {show.month} · {show.time} · {show.format} · Screen 1
            </span>
            <button
              type="button"
              onClick={() => setStep('shows')}
              className="font-semibold text-[#111115] underline decoration-black/20 underline-offset-2 hover:decoration-black/60"
            >
              Change show
            </button>
          </div>

          <TicketStepper value={tickets} max={max} onChange={changeTickets} />

          <SeatPicker
            template={template}
            soldSeats={show.soldSeats}
            selectedSeats={seats}
            full={seats.length >= safeTickets}
            submitting={submitting}
            onToggle={toggleSeat}
          />

          <SelectedSeatsNote seats={seats} />

          <BookingActions
            tickets={safeTickets}
            unitPrice={show.price}
            hint={
              missing > 0
                ? `Select ${missing} more seat${missing === 1 ? '' : 's'}`
                : null
            }
            disabled={seats.length !== safeTickets}
            submitting={submitting}
            onConfirm={() =>
              onConfirm(safeTickets, {
                template: 'theatre',
                showId: show.id,
                seats,
              })
            }
          />
        </div>
      )}
    </div>
  )
}
