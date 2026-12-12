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
    return 'border border-white/15 bg-white/10 text-[#C7E6E4]'
  }
  if (hasStarted(booking.event.dateTime)) {
    return 'border border-[#6CE7DD]/35 bg-[#6CE7DD]/15 text-[#A9F5EE]'
  }
  return 'border border-[#FAFFB2]/35 bg-[#FAFFB2]/15 text-[#FAFFB2]'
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
    <div className="space-y-6">
      <section className="tixora-glass-panel rounded-2xl p-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">My bookings</h1>
        <p className="mt-1 text-sm text-[#C7E6E4]">Your tickets, newest first.</p>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => { setLoading(true); void load() }} />}

      {loading ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="tixora-glass-card h-32 animate-pulse rounded-2xl" />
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
                className="tixora-glass-panel rounded-2xl p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-white">{booking.event.name}</h2>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(booking)}`}>
                        {statusLabel(booking)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#C7E6E4]">
                      {booking.event.venue} · {formatDateTime(booking.event.dateTime)}
                    </p>
                  </div>
                  {cancellable && (
                    <button
                      type="button"
                      onClick={() => setTarget(booking)}
                      className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 py-1.5 text-sm font-medium text-rose-200 transition hover:bg-rose-500/20"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-white/15 pt-4 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-[#9CC7C4]">Tickets</dt>
                    <dd className="font-semibold text-white">{booking.tickets}</dd>
                  </div>
                  <div>
                    <dt className="text-[#9CC7C4]">Total paid</dt>
                    <dd className="font-semibold text-[#FAFFB2]">{formatMoney(booking.totalPrice)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#9CC7C4]">Booked</dt>
                    <dd className="font-semibold text-white">{formatDateTime(booking.bookedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#9CC7C4]">Booking ID</dt>
                    <dd className="truncate font-mono text-xs text-[#A9F5EE]">{booking.id}</dd>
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
