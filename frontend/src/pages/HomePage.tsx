import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BadgeCheck,
  CalendarX2,
  MapPin,
  Sparkles,
  Wallet,
} from 'lucide-react'
import BookingModal from '../components/BookingModal'
import EventCard from '../components/EventCard'
import { EmptyState, ErrorBanner, SkeletonGrid } from '../components/Feedback'
import SearchFilters from '../components/SearchFilters'
import { bookTickets, listEvents, searchEvents, ApiError } from '../api/client'
import type { BookingMetadata, EventFilters, EventItem } from '../api/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const HERO_TEXT = 'Find your next night out — pick your seats and book in seconds.'

function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState('')

  useEffect(() => {
    setShown('')
    let index = 0
    const timer = setInterval(() => {
      index += 1
      setShown(text.slice(0, index))
      if (index >= text.length) clearInterval(timer)
    }, 28)
    return () => clearInterval(timer)
  }, [text])

  return (
    <span aria-label={text}>
      {shown}
      <span aria-hidden="true" className="typewriter-caret ml-0.5 text-cyan-300">
        |
      </span>
    </span>
  )
}

const perks = [
  { icon: BadgeCheck, title: 'Instant confirmation', copy: 'Your seats are locked in the moment you book.' },
  { icon: Wallet, title: 'Transparent pricing', copy: 'One clear total — no surprise fees at checkout.' },
  { icon: CalendarX2, title: 'Easy cancellation', copy: 'Cancel before the event starts and seats are released.' },
]

export default function HomePage() {
  const { token } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const navCategory = searchParams.get('category') ?? ''

  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState<EventFilters>({})
  const [availableOnly, setAvailableOnly] = useState(false)
  const [selected, setSelected] = useState<EventItem | null>(null)
  const [booking, setBooking] = useState(false)
  const [bookingRetry, setBookingRetry] = useState(0)
  const [resetNonce, setResetNonce] = useState(0)

  const visibleEvents = availableOnly
    ? events.filter((event) => event.seatsAvailable > 0)
    : events
  const hasFilters = Object.values(applied).some(Boolean) || availableOnly

  const load = useCallback(
    async (filters: EventFilters) => {
      if (!token) return
      setError(null)
      try {
        const hasAny = Object.values(filters).some(Boolean)
        const data = hasAny ? await searchEvents(token, filters) : await listEvents(token)
        setEvents(data)
      } catch (caught) {
        const message = caught instanceof ApiError ? caught.message : 'Could not load events'
        setError(message)
        toast.push(message, 'error')
      } finally {
        setLoading(false)
        setSearching(false)
      }
    },
    [token, toast],
  )

  // Navbar category links are reflected in the URL; keep the list in sync.
  useEffect(() => {
    const filters: EventFilters = navCategory ? { category: navCategory } : {}
    setApplied(filters)
    setLoading(true)
    void load(filters)
  }, [navCategory, load])

  const search = (filters: EventFilters) => {
    setApplied(filters)
    setLoading(true)
    setSearching(true)
    void load(filters)
  }

  const reset = () => {
    setSearchParams({}, { replace: true })
    setApplied({})
    setAvailableOnly(false)
    setResetNonce((value) => value + 1)
    setLoading(true)
    void load({})
  }

  const confirmBooking = async (tickets: number, metadata: BookingMetadata) => {
    if (!token || !selected) return
    setBooking(true)
    try {
      await bookTickets(token, selected.id, tickets, metadata)
      toast.push(
        `Booked ${tickets} ticket${tickets === 1 ? '' : 's'} for ${selected.name}`,
        'success',
      )
      setSelected(null)
      await load(applied)
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Booking failed', 'error')
      const staleInventoryCodes = [
        'INSUFFICIENT_SEATS',
        'SEAT_ALREADY_BOOKED',
        'ZONE_CAPACITY_EXCEEDED',
        'STAND_CAPACITY_EXCEEDED',
        'TIME_SLOT_CAPACITY_EXCEEDED',
        'TIME_SLOT_STARTED',
      ]
      if (
        caught instanceof ApiError &&
        staleInventoryCodes.includes(caught.code)
      ) {
        setBookingRetry((value) => value + 1)
        await load(applied)
      }
    } finally {
      setBooking(false)
    }
  }

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <img
          src="/hero-concert.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/70 to-ink" />
        <div className="absolute inset-0 bg-[radial-gradient(50rem_30rem_at_50%_-10%,rgb(34_211_238/0.18),transparent_70%)]" />

        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5" />
              Live seats · instant booking
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Book Concerts, Sports, Theatre, Comedy &amp; More
            </h1>
            <p className="mx-auto mt-4 min-h-6 max-w-2xl text-base text-slate-300 sm:text-lg">
              <Typewriter text={HERO_TEXT} />
            </p>
          </div>

          <div className="mt-9">
            <SearchFilters
              key={`${navCategory}-${resetNonce}`}
              initialCategory={navCategory}
              onSearch={search}
              onReset={reset}
              onAvailabilityChange={setAvailableOnly}
              count={visibleEvents.length}
              busy={searching}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid gap-3 py-8 sm:grid-cols-3">
          {perks.map(({ icon: Icon, title, copy }) => (
            <div key={title} className="glass-card flex items-start gap-3 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="mt-0.5 text-xs text-slate-400">{copy}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white">Upcoming events</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-cyan-300" />
              {hasFilters ? 'Search results' : 'Hand-picked nights out near you.'}
            </p>
          </div>
          {!loading && (
            <p className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
              {visibleEvents.length} event{visibleEvents.length === 1 ? '' : 's'}
            </p>
          )}
        </div>

        <div className="mt-5 space-y-4">
          {error && (
            <ErrorBanner
              message={error}
              onRetry={() => {
                setLoading(true)
                void load(applied)
              }}
            />
          )}

          {loading ? (
            <SkeletonGrid />
          ) : visibleEvents.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No events match your filters' : 'No upcoming events'}
              message={
                hasFilters
                  ? 'Try a different name or venue, category, date or price range.'
                  : 'Check back soon — new events will appear here.'
              }
              action={
                hasFilters ? (
                  <button type="button" onClick={reset} className="btn-primary">
                    Reset filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleEvents.map((event) => (
                <EventCard key={event.id} event={event} onBook={setSelected} />
              ))}
            </div>
          )}
        </div>
      </div>

      <BookingModal
        key={`${selected?.id ?? 'none'}-${bookingRetry}`}
        event={selected}
        token={token}
        submitting={booking}
        onClose={() => setSelected(null)}
        onConfirm={confirmBooking}
      />
    </>
  )
}
