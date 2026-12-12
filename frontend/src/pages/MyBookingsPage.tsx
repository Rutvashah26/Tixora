import { useCallback, useEffect, useState } from 'react'
import { Armchair, CalendarDays, MapPin, Ticket, XCircle } from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import { EmptyState, ErrorBanner } from '../components/Feedback'
import { cancelBooking, listMyBookings, ApiError } from '../api/client'
import type { Booking } from '../api/types'
import { formatDateTime, formatMoney, hasStarted } from '../lib/format'
import { summariseMetadata } from '../lib/bookingLabels'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

function MetadataChip({ label }: { label: string }) {
  return (
    <span className="rounded-md border border-cyan-400/25 bg-cyan-400/10 px-2 py-0.5 text-[11px] font-medium text-cyan-200">
      {label}
    </span>
  )
}

function statusBadge(booking: Booking) {
  if (booking.status === 'cancelled') {
    return 'border-slate-500/40 bg-slate-500/10 text-slate-300'
  }
  if (hasStarted(booking.event.dateTime)) {
    return 'border-sky-400/40 bg-sky-500/10 text-sky-200'
  }
  return 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
}

function statusLabel(booking: Booking) {
  if (booking.status === 'cancelled') return 'Cancelled'
  if (hasStarted(booking.event.dateTime)) return 'Confirmed · event started'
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
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">My bookings</h1>
          <p className="mt-1 text-sm text-slate-400">Your tickets, newest first.</p>
        </div>
        {!loading && bookings.length > 0 && (
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
            {bookings.length} booking{bookings.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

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
        ) : (
          <ul className="space-y-4">
            {bookings.map((booking) => {
              const cancelled = booking.status === 'cancelled'
              const cancellable = !cancelled && !hasStarted(booking.event.dateTime)
              return (
                <li
                  key={booking.id}
                  className={`glass-panel relative overflow-hidden p-5 ${
                    cancelled ? 'opacity-70' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 w-1 ${
                      cancelled ? 'bg-slate-600' : 'bg-gradient-to-b from-cyan-400 to-teal-300'
                    }`}
                  />

                  <div className="flex flex-wrap items-start justify-between gap-3 pl-1">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-white">{booking.event.name}</h2>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(booking)}`}
                        >
                          {statusLabel(booking)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-cyan-300/80" />
                          {booking.event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-cyan-300/80" />
                          {formatDateTime(booking.event.dateTime)}
                        </span>
                      </div>
                      {booking.metadata && (() => {
                        const summary = summariseMetadata(booking.metadata)
                        if (summary.generalAdmission) {
                          return (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                <Armchair className="h-3.5 w-3.5 text-cyan-300/70" />
                                General admission
                              </span>
                            </div>
                          )
                        }

                        return (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {summary.seats.length > 0 && (
                              <>
                                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                  <Armchair className="h-3.5 w-3.5 text-cyan-300/70" />
                                  Seats
                                </span>
                                {summary.seats.map((seat) => (
                                  <span
                                    key={seat}
                                    className="rounded-md border border-cyan-400/25 bg-cyan-400/10 px-2 py-0.5 font-mono text-[11px] font-medium text-cyan-200"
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
                          </div>
                        )
                      })()}
                    </div>
                    {cancellable && (
                      <button
                        type="button"
                        onClick={() => setTarget(booking)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel booking
                      </button>
                    )}
                  </div>

                  <div className="my-4 border-t border-dashed border-white/15" />

                  <dl className="grid grid-cols-2 gap-3 pl-1 text-sm sm:grid-cols-4">
                    <div className="flex items-start gap-2">
                      <Ticket className="mt-0.5 h-4 w-4 text-cyan-300/70" />
                      <div>
                        <dt className="text-xs text-slate-500">Tickets</dt>
                        <dd className="font-semibold text-slate-100">{booking.tickets}</dd>
                      </div>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Total paid</dt>
                      <dd className="font-semibold text-slate-100">
                        {formatMoney(booking.totalPrice)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Booked</dt>
                      <dd className="font-semibold text-slate-100">
                        {formatDateTime(booking.bookedAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Booking ID</dt>
                      <dd className="truncate font-mono text-xs text-slate-400">{booking.id}</dd>
                    </div>
                  </dl>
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
  )
}
