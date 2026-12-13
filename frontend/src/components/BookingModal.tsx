import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import Modal from './Modal'
import MovieBookingModal from './movies/MovieBookingModal'
import SeatMapBookingModal from './booking/SeatMapBookingModal'
import ZoneStandBookingModal from './booking/ZoneStandBookingModal'
import TimeSlotBookingModal from './booking/TimeSlotBookingModal'
import StandardBookingModal from './booking/StandardBookingModal'
import { fetchAvailability, ApiError } from '../api/client'
import { bookingTemplateKind } from '../lib/seatTemplates'
import { categoryLabel } from '../lib/format'
import type {
  BookingMetadata,
  EventAvailability,
  EventItem,
} from '../api/types'

interface BookingModalProps {
  event: EventItem | null
  token: string | null
  submitting: boolean
  onClose: () => void
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

interface TemplateProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

function Template({
  event,
  availability,
  submitting,
  onConfirm,
}: TemplateProps) {
  if (event.category === 'theatre') {
    return (
      <MovieBookingModal
        event={event}
        availability={availability}
        submitting={submitting}
        onConfirm={onConfirm}
      />
    )
  }

  switch (bookingTemplateKind(event.category)) {
    case 'seatmap':
      return (
        <SeatMapBookingModal
          event={event}
          availability={availability}
          submitting={submitting}
          onConfirm={onConfirm}
        />
      )
    case 'zone':
      return (
        <ZoneStandBookingModal
          event={event}
          availability={availability}
          submitting={submitting}
          onConfirm={onConfirm}
        />
      )
    case 'timeslot':
      return (
        <TimeSlotBookingModal
          event={event}
          availability={availability}
          submitting={submitting}
          onConfirm={onConfirm}
        />
      )
    default:
      return (
        <StandardBookingModal
          event={event}
          availability={availability}
          submitting={submitting}
          onConfirm={onConfirm}
        />
      )
  }
}

export default function BookingModal({
  event,
  token,
  submitting,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const eventId = event?.id ?? null
  const [availability, setAvailability] = useState<EventAvailability | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    setAvailability(null)
    setError(null)
    setLoading(false)
    setNonce(0)
  }, [eventId])

  const load = useCallback(async () => {
    if (!eventId) return
    if (!token) {
      setError('Sign in again to load live availability')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAvailability(token, eventId)
      setAvailability(data)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not load live availability',
      )
    } finally {
      setLoading(false)
    }
  }, [eventId, token])

  useEffect(() => {
    if (eventId) void load()
  }, [eventId, load, nonce])

  if (!event) return null

  const body = (() => {
    if (loading || (!availability && !error)) {
      return (
        <div className="space-y-3" aria-busy="true">
          <div className="h-5 w-40 animate-pulse rounded bg-black/8" />
          <div className="h-16 animate-pulse rounded-2xl bg-black/5" />
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 24 }, (_, index) => (
              <div
                key={index}
                className="h-7 animate-pulse rounded-t-lg bg-black/5"
              />
            ))}
          </div>
          <div className="h-12 animate-pulse rounded-xl bg-black/5" />
        </div>
      )
    }

    if (error) {
      return (
        <div className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </p>
          <button
            type="button"
            onClick={() => setNonce((value) => value + 1)}
            className="btn-ghost"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      )
    }

    return (
      <Template
        key={event.id}
        event={event}
        availability={availability!}
        submitting={submitting}
        onConfirm={onConfirm}
      />
    )
  })()

  return (
    <Modal open title={`Book ${event.name}`} onClose={onClose} size="lg">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-[#7c7885]">
        <span className="rounded-full border border-black/8 bg-[#f4f1ee] px-2 py-0.5 font-semibold uppercase tracking-wide text-[#4b4654]">
          {categoryLabel(event.category)}
        </span>
        <span className="font-mono text-[11px] text-[#a09aab]">{event.code}</span>
        <span aria-hidden="true">·</span>
        <span>{event.venue}</span>
      </div>
      {body}
    </Modal>
  )
}
