import { useCallback, useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import { EmptyState, ErrorBanner } from '../components/Feedback'
import { cancelBooking, listMyBookings, ApiError } from '../api/client'
import type { Booking } from '../api/types'
import { formatDateTime, formatMoney, hasStarted } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

function statusBadge(booking: Booking) {
  if (booking.status === 'cancelled') {
    return 'bg-slate-700/60 text-slate-300'
  }
  if (hasStarted(booking.event.dateTime)) {
    return 'bg-sky-500/15 text-sky-200'
  }
  return 'bg-emerald-500/15 text-emerald-200'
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
      setError(caught instanceof ApiError ? caught.message : 'Could not load bookings')
    } finally {
      setLoading(false)
    }
  }, [token])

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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">My bookings</h1>
        <p className="mt-1 text-sm text-slate-400">Your tickets, newest first.</p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => { setLoading(true); void load() }} />}

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          message="Book an event from the Events page and it will show up here."
        />
      ) : (
        <ul className="space-y-3">
          {bookings.map((booking) => {
            const cancellable = booking.status === 'confirmed' && !hasStarted(booking.event.dateTime)
            return (
              <li
                key={booking.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-white">{booking.event.name}</h2>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(booking)}`}>
                        {statusLabel(booking)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-400">
                      {booking.event.venue} · {formatDateTime(booking.event.dateTime)}
                    </p>
                  </div>
                  {cancellable && (
                    <button
                      type="button"
                      onClick={() => setTarget(booking)}
                      className="rounded-lg border border-rose-400/50 px-3 py-1.5 text-sm font-medium text-rose-200 transition hover:bg-rose-500/10"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-500">Tickets</dt>
                    <dd className="font-semibold text-slate-100">{booking.tickets}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Total paid</dt>
                    <dd className="font-semibold text-slate-100">{formatMoney(booking.totalPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Booked</dt>
                    <dd className="font-semibold text-slate-100">{formatDateTime(booking.bookedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Booking ID</dt>
                    <dd className="truncate font-mono text-xs text-slate-400">{booking.id}</dd>
                  </div>
                </dl>
              </li>
            )
          })}
        </ul>
      )}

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
