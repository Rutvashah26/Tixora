import { useCallback, useEffect, useState } from 'react'
import { Armchair, CalendarDays, MapPin, Search, Ticket, XCircle } from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import { EmptyState, ErrorBanner } from '../components/Feedback'
import { cancelBooking, listMyBookings, ApiError } from '../api/client'
import type { Booking } from '../api/types'
import { formatDateTime, formatMoney } from '../lib/format'
import { eventPoster } from '../lib/eventArt'
import { bookingShowStart, summariseMetadata } from '../lib/bookingLabels'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

function MetadataChip({ label }: { label: string }) {
  return (
    <span className="rounded-md border border-[#dcd6e8] bg-[#f2eef8] px-2 py-0.5 text-[11px] font-medium text-[#4b387a]">
      {label}
    </span>
  )
}

function hasStarted(booking: Booking): boolean {
  const start = bookingShowStart(booking.metadata) ?? new Date(booking.event.dateTime)
  return start.getTime() <= Date.now()
}

function statusBadge(booking: Booking) {
  if (booking.status === 'cancelled') {
    return 'border-slate-300 bg-slate-100 text-slate-600'
  }
  if (hasStarted(booking)) {
    return 'border-sky-200 bg-sky-50 text-sky-700'
  }
  return 'border-emerald-200 bg-emerald-50 text-emerald-700'
}

function statusLabel(booking: Booking) {
  if (booking.status === 'cancelled') return 'Cancelled'
  if (hasStarted(booking)) {
    return booking.event.category === 'theatre' ? 'Confirmed · show started' : 'Confirmed · event started'
  }
  return 'Confirmed'
}

export default function MyBookingsPage() {
  const { token } = useAuth()
  const toast = useToast()

  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [target, setTarget] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [query, setQuery] = useState('')

  const visibleBookings = bookings.filter((booking) => {
    const needle = query.trim().toLowerCase()
    if (!needle) return true
    const haystack = `${booking.event.name} ${booking.event.venue} ${booking.id} ${booking.event.code}`.toLowerCase()
    return haystack.includes(needle)
  })

  const load = useCallback(async () => {
    if (!token) return
    setError(null)
    try {
      setBookings(await listMyBookings(token))
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Could not load bookings'
      setError(message)
      toast.push(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [token, toast])

  useEffect(() => {
    void load()
  }, [load])

  const confirmCancel = async () => {
    if (!token || !target) return
    setCancelling(true)
    try {
      const updated = await cancelBooking(token, target.id)
      setBookings((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      toast.push('Booking cancelled and seats released', 'success')
      setTarget(null)
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not cancel booking', 'error')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="landing-hero mx-2 mt-1 rounded-[28px] border border-white/60 shadow-[0_40px_100px_-60px_rgba(46,34,68,0.5)] sm:mx-3">
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141418] sm:text-3xl">
            My <span className="font-editorial italic font-normal">bookings</span>
          </h1>
          <p className="mt-1 text-sm text-[#6c6a75]">Your tickets, newest first.</p>
        </div>
        {!loading && bookings.length > 0 && (
          <span className="rounded-full border border-black/8 bg-white px-3 py-1 text-xs font-medium text-[#4b4654] shadow-xs">
            {query.trim()
              ? `${visibleBookings.length} of ${bookings.length}`
              : bookings.length}{' '}
            booking{bookings.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {!loading && bookings.length > 0 && (
        <div className="relative mt-4 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b8694]" />
          <input
            type="search"
            aria-label="Search bookings"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by event, venue or booking ID…"
            className="field-input w-full py-2.5 pl-10 [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
      )}

      <div className="mt-6 space-y-4">
        {error && (
          <ErrorBanner
            message={error}
            onRetry={() => {
              setLoading(true)
              void load()
            }}
          />
        )}

        {loading ? (
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="glass-card h-36 animate-pulse p-5" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            message="Book an event from the Events page and it will show up here."
          />
        ) : visibleBookings.length === 0 ? (
          <EmptyState
            title="No bookings match your search"
            message="Try a different event name, venue or booking ID."
            action={
              <button type="button" onClick={() => setQuery('')} className="btn-ghost">
                Clear search
              </button>
            }
          />
        ) : (
          <ul className="space-y-4">
            {visibleBookings.map((booking) => {
              const cancelled = booking.status === 'cancelled'
              const cancellable = !cancelled && !hasStarted(booking)
              const summary = summariseMetadata(booking.metadata)
              return (
                <li
                  key={booking.id}
                  className={`glass-panel relative overflow-hidden p-5 ${
                    cancelled ? 'opacity-75' : ''
                  }`}
                >
                  <div className="flex gap-4">
                    <img
                      src={eventPoster(booking.event)}
                      alt=""
                      loading="lazy"
                      className="hidden h-24 w-16 shrink-0 rounded-lg object-cover object-top shadow-sm sm:block"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-semibold text-[#141418]">
                              {booking.event.name}
                            </h2>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(booking)}`}
                            >
                              {statusLabel(booking)}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#6c6a75]">
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-[#9a94a6]" />
                              {booking.event.venue}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays className="h-3.5 w-3.5 text-[#9a94a6]" />
                              {booking.event.category === 'theatre' && summary.show
                                ? summary.show
                                : formatDateTime(booking.event.dateTime)}
                            </span>
                          </div>
                          {booking.metadata && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {summary.generalAdmission ? (
                                <span className="inline-flex items-center gap-1.5 text-xs text-[#7c7885]">
                                  <Armchair className="h-3.5 w-3.5 text-[#9a94a6]" />
                                  General admission
                                </span>
                              ) : (
                                <>
                                  {summary.seats.length > 0 && (
                                    <>
                                      <span className="inline-flex items-center gap-1 text-xs text-[#7c7885]">
                                        <Armchair className="h-3.5 w-3.5 text-[#9a94a6]" />
                                        Seats
                                      </span>
                                      {summary.seats.map((seat) => (
                                        <span
                                          key={seat}
                                          className="rounded-md border border-[#dcd6e8] bg-[#f2eef8] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4b387a]"
                                        >
                                          {seat}
                                        </span>
                                      ))}
                                    </>
                                  )}
                                  {summary.zone && <MetadataChip label={summary.zone} />}
                                  {summary.stand && <MetadataChip label={summary.stand} />}
                                  {summary.timeSlot && (
                                    <MetadataChip label={summary.timeSlot} />
                                  )}
                                  {summary.pass && (
                                    <MetadataChip
                                      label={
                                        summary.attendee
                                          ? `${summary.pass} · ${summary.attendee}`
                                          : summary.pass
                                      }
                                    />
                                  )}
                                  {summary.organization && (
                                    <MetadataChip label={summary.organization} />
                                  )}
                                  {summary.note && <MetadataChip label={summary.note} />}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                        {cancellable && (
                          <button
                            type="button"
                            onClick={() => setTarget(booking)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 shadow-xs transition hover:border-rose-300 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel booking
                          </button>
                        )}
                      </div>

                      <div className="my-4 border-t border-dashed border-black/10" />

                      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                        <div className="flex items-start gap-2">
                          <Ticket className="mt-0.5 h-4 w-4 text-[#9a94a6]" />
                          <div>
                            <dt className="text-xs text-[#8a8494]">Tickets</dt>
                            <dd className="font-semibold text-[#141418]">
                              {booking.tickets}
                            </dd>
                          </div>
                        </div>
                        <div>
                          <dt className="text-xs text-[#8a8494]">Total paid</dt>
                          <dd className="font-semibold text-[#141418]">
                            {formatMoney(booking.totalPrice)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-[#8a8494]">Booked</dt>
                          <dd className="font-semibold text-[#141418]">
                            {formatDateTime(booking.bookedAt)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-[#8a8494]">Booking ID</dt>
                          <dd className="truncate font-mono text-xs text-[#6c6a75]">
                            {booking.id}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={target !== null}
        title="Cancel this booking?"
        message={
          target
            ? `Cancelling releases ${target.tickets} ticket${target.tickets === 1 ? '' : 's'} for ${target.event.name}. This cannot be undone.`
            : ''
        }
        confirmLabel="Cancel booking"
        busy={cancelling}
        onConfirm={confirmCancel}
        onClose={() => setTarget(null)}
      />
    </div>
    </div>
  )
}
