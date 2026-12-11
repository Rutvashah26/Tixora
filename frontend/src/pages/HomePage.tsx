import { useCallback, useEffect, useState } from 'react'
import BookingModal from '../components/BookingModal'
import EventCard from '../components/EventCard'
import { EmptyState, ErrorBanner, SkeletonGrid } from '../components/Feedback'
import SearchFilters from '../components/SearchFilters'
import { bookTickets, listEvents, searchEvents, ApiError } from '../api/client'
import type { EventFilters, EventItem } from '../api/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function HomePage() {
  const { token } = useAuth()
  const toast = useToast()

  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState<EventFilters>({})
  const [selected, setSelected] = useState<EventItem | null>(null)
  const [booking, setBooking] = useState(false)

  const hasFilters = Object.values(applied).some(Boolean)

  const load = useCallback(
    async (filters: EventFilters) => {
      if (!token) return
      setError(null)
      try {
        const hasAny = Object.values(filters).some(Boolean)
        const data = hasAny ? await searchEvents(token, filters) : await listEvents(token)
        setEvents(data)
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : 'Could not load events')
      } finally {
        setLoading(false)
        setSearching(false)
      }
    },
    [token],
  )

  useEffect(() => {
    void load({})
  }, [load])

  const search = (filters: EventFilters) => {
    setApplied(filters)
    setLoading(true)
    setSearching(true)
    void load(filters)
  }

  const reset = () => {
    setApplied({})
    setLoading(true)
    void load({})
  }

  const confirmBooking = async (tickets: number) => {
    if (!token || !selected) return
    setBooking(true)
    try {
      await bookTickets(token, selected.id, tickets)
      toast.push(`Booked ${tickets} ticket${tickets === 1 ? '' : 's'} for ${selected.name}`, 'success')
      setSelected(null)
      await load(applied)
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Booking failed', 'error')
      if (caught instanceof ApiError && caught.code === 'INSUFFICIENT_SEATS') {
        await load(applied)
      }
    } finally {
      setBooking(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Explore the events</h1>
          <p className="mt-1 text-sm text-slate-400">
            {hasFilters ? 'Search results' : 'Find your next night out, pick your seats and book in seconds.'}
          </p>
        </div>
        {!loading && (
          <p className="text-sm text-slate-400">
            {events.length} event{events.length === 1 ? '' : 's'}
          </p>
        )}
      </div>

      <SearchFilters onSearch={search} onReset={reset} busy={searching} />

      {error && <ErrorBanner message={error} onRetry={() => { setLoading(true); void load(applied) }} />}

      {loading ? (
        <SkeletonGrid />
      ) : events.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No matching events' : 'No upcoming events'}
          message={
            hasFilters
              ? 'Try a different name or venue, category or date range, or reset the filters.'
              : 'Check back soon — new events will appear here.'
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setSelected} />
          ))}
        </div>
      )}

      <BookingModal
        event={selected}
        submitting={booking}
        onClose={() => setSelected(null)}
        onConfirm={confirmBooking}
      />
    </div>
  )
}
