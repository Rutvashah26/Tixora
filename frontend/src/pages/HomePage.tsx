import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BadgeCheck,
  CalendarX2,
  Drama,
  Images,
  LayoutGrid,
  MapPin,
  Mic,
  Music2,
  Presentation,
  Tent,
  Trophy,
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

const eventCategories = [
  { value: '', label: 'All Events', icon: LayoutGrid },
  { value: 'concert', label: 'Concerts', icon: Music2 },
  { value: 'sports', label: 'Sports', icon: Trophy },
  { value: 'theatre', label: 'Movies', icon: Drama },
  { value: 'conference', label: 'Conferences', icon: Presentation },
  { value: 'comedy', label: 'Comedy', icon: Mic },
  { value: 'festival', label: 'Festivals', icon: Tent },
  { value: 'exhibition', label: 'Exhibitions', icon: Images },
]

function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState(() =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? text : '',
  )

  useEffect(() => {
    // Respect reduced-motion: show the full line statically, no looping.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    let timer: ReturnType<typeof setTimeout>
    let cancelled = false
    let index = 0
    let deleting = false

    const tick = () => {
      if (cancelled) return
      if (!deleting) {
        index += 1
        setShown(text.slice(0, index))
        if (index >= text.length) {
          deleting = true
          timer = setTimeout(tick, 2200)
          return
        }
        timer = setTimeout(tick, 28)
      } else {
        index -= 1
        setShown(text.slice(0, index))
        if (index <= 0) {
          deleting = false
          timer = setTimeout(tick, 400)
          return
        }
        timer = setTimeout(tick, 14)
      }
    }

    timer = setTimeout(tick, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [text])

  return (
    <span aria-label={text}>
      {shown}
      <span aria-hidden="true" className="typewriter-caret ml-0.5 text-[#111115]">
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
    // Category selection lives below "Upcoming events" now (URL param);
    // fold it into every search so name/date/price filters keep it.
    const merged: EventFilters = navCategory ? { ...filters, category: navCategory } : filters
    setApplied(merged)
    setLoading(true)
    setSearching(true)
    void load(merged)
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
      <section className="landing-hero relative isolate mx-2 mt-1 flex min-h-[660px] flex-col overflow-hidden rounded-[28px] border border-white/60 shadow-[0_40px_100px_-60px_rgba(46,34,68,0.5)] sm:mx-3 sm:min-h-[calc(100svh-9.25rem)]">
        {/* Layered misty mountain range */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 480"
          preserveAspectRatio="xMidYMax slice"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[82%] w-full select-none"
        >
          <defs>
            <linearGradient id="homeMtnSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="100%" stopColor="#fdfbf9" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="homeMtnBack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c7bdd2" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#f2eaee" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="homeMtnMid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a89fb8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f6efe9" stopOpacity="0.12" />
            </linearGradient>
            <linearGradient id="homeMtnFront" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8f88a3" stopOpacity="0.55" />
              <stop offset="58%" stopColor="#d9d2dc" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#fbf8f6" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id="homeMistWash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbf8f5" stopOpacity="0" />
              <stop offset="55%" stopColor="#fbf8f5" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#fcfaf8" stopOpacity="1" />
            </linearGradient>
            <filter id="homeMtnSoft" x="-10%" y="-10%" width="120%" height="130%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <filter id="homeMtnSoftMid" x="-10%" y="-10%" width="120%" height="130%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          <rect x="0" y="0" width="1440" height="480" fill="url(#homeMtnSky)" />
          <path
            d="M0,300 L120,236 L212,270 L330,156 L424,234 L520,118 L612,226 L704,88 L792,232 L902,166 L1012,250 L1132,148 L1252,236 L1352,184 L1440,228 L1440,480 L0,480 Z"
            fill="url(#homeMtnBack)"
            filter="url(#homeMtnSoft)"
          />
          <path
            d="M0,352 L112,286 L232,322 L332,238 L432,302 L542,204 L642,292 L762,178 L862,280 L982,218 L1102,300 L1212,230 L1332,296 L1440,236 L1440,480 L0,480 Z"
            fill="url(#homeMtnMid)"
            filter="url(#homeMtnSoftMid)"
          />
          <path
            d="M0,388 L132,320 L252,358 L362,284 L472,344 L582,270 L702,350 L822,274 L942,340 L1062,280 L1182,344 L1302,294 L1440,330 L1440,480 L0,480 Z"
            fill="url(#homeMtnFront)"
          />
          <ellipse cx="250" cy="362" rx="350" ry="64" fill="#fdfaf7" opacity="0.7" />
          <ellipse cx="760" cy="378" rx="440" ry="74" fill="#fdfaf7" opacity="0.82" />
          <ellipse cx="1230" cy="364" rx="330" ry="64" fill="#fdfaf7" opacity="0.74" />
          <rect x="0" y="250" width="1440" height="230" fill="url(#homeMistWash)" />
        </svg>

        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-6 pt-12 text-center sm:px-8 sm:pt-16">
          <h1 className="max-w-4xl text-[clamp(2.35rem,7vw,4.35rem)] font-medium leading-[1.04] tracking-[-0.035em] text-[#141418]">
            <span>Effortless</span>
            <span className="hero-badge-tile mx-1.5 sm:mx-3" aria-hidden="true">
              <svg viewBox="0 0 36 36" className="h-6 w-6">
                <defs>
                  <linearGradient id="heroWindowSky" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#8ecdf4" />
                    <stop offset="55%" stopColor="#bfe3f8" />
                    <stop offset="100%" stopColor="#f0d8f7" />
                  </linearGradient>
                </defs>
                <rect x="3" y="3" width="30" height="30" rx="9" fill="url(#heroWindowSky)" />
                <path
                  d="M7 24 Q14 17 21 21 T31 18 L31 30 Q31 32 29 32 L7 32 Q5 32 5 30 Z"
                  fill="#ffffff"
                  opacity="0.75"
                />
                <path
                  d="M12 13.5h12a1 1 0 0 1 1 1v1.2a1.9 1.9 0 0 0 0 3.8v1.2a1 1 0 0 1-1 1H12a1 1 0 0 1-1-1v-1.2a1.9 1.9 0 0 0 0-3.8v-1.2a1 1 0 0 1 1-1Z"
                  fill="#111115"
                  opacity="0.9"
                />
              </svg>
            </span>
            <span className="font-editorial inline-block font-normal italic tracking-[-0.01em] whitespace-nowrap">
              Event Booking,
            </span>
            <br />
            <span>Smarter Nights Out</span>
          </h1>

          <p className="mt-4 min-h-12 max-w-2xl text-sm text-[#5d5a66] sm:min-h-6 sm:text-base">
            <Typewriter text={HERO_TEXT} />
          </p>

          <div className="mt-9 w-full max-w-4xl text-left">
            <SearchFilters
              key={`${navCategory}-${resetNonce}`}
              onSearch={search}
              onReset={reset}
              onAvailabilityChange={setAvailableOnly}
              count={visibleEvents.length}
              busy={searching}
            />
          </div>
        </div>

        <div className="relative z-10 mt-auto flex flex-wrap items-center justify-center gap-x-9 gap-y-2 px-6 pb-6 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#5b5566]/45 select-none sm:gap-x-12 sm:pb-8 sm:text-[13px]">
          <span>Narendra Modi Stadium</span>
          <span className="font-editorial text-base italic lowercase tracking-normal">Sabarmati Riverfront</span>
          <span>Jio World Centre</span>
          <span className="font-editorial text-base italic tracking-normal">Pragati Maidan</span>
          <span>BIEC Bengaluru</span>
          <span>Rann of Kutch</span>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid gap-3 pt-10 sm:grid-cols-3">
          {perks.map(({ icon: Icon, title, copy }, idx) => {
            const tint =
              idx === 0
                ? 'bg-[#f1ebf5]'
                : idx === 1
                  ? 'bg-[#f6ece7]'
                  : 'bg-[#eaeef6]'
            return (
              <div key={title} className="glass-card flex items-start gap-3 p-4">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tint} text-[#2b2638]`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#141418]">{title}</p>
                  <p className="mt-0.5 text-xs text-[#6c6a75]">{copy}</p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-9">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#141418] sm:text-3xl">
              Upcoming <span className="font-editorial italic font-normal">events</span>
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[#6c6a75]">
              <MapPin className="h-3.5 w-3.5 text-[#3b3844]" />
              {hasFilters ? 'Search results' : 'Hand-picked nights out near you.'}
            </p>
          </div>
          {!loading && (
            <p className="rounded-full border border-black/10 bg-white px-3.5 py-1 text-xs font-medium text-[#3b3844] shadow-xs">
              {visibleEvents.length} event{visibleEvents.length === 1 ? '' : 's'}
            </p>
          )}
        </div>

        <div
          className="mt-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Filter by category"
        >
          {eventCategories.map(({ value, label, icon: Icon }) => {
            const active = navCategory === value
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() => setSearchParams(value ? { category: value } : {})}
                className={`category-chip ${active ? 'category-chip-active' : 'category-chip-idle'}`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                {label}
              </button>
            )
          })}
        </div>

        <div className="mt-6 space-y-4">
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
