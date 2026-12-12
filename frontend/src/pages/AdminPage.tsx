import { useCallback, useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import EventForm from '../components/EventForm'
import { Field } from '../components/Field'
import { EmptyState, ErrorBanner } from '../components/Feedback'
import Modal from '../components/Modal'
import {
  addSeats,
  createEvent,
  deleteEvent,
  searchEvents,
  updateEvent,
  ApiError,
} from '../api/client'
import type { EventInput, EventItem } from '../api/types'
import { categoryLabel, formatDateTime, formatMoney, hasStarted } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function AdminPage() {
  const { token } = useAuth()
  const toast = useToast()

  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<EventItem | null>(null)
  const [saving, setSaving] = useState(false)

  const [deleting, setDeleting] = useState<EventItem | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null)
  const [seatAmount, setSeatAmount] = useState('10')
  const [seatError, setSeatError] = useState<string | null>(null)
  const [seatBusy, setSeatBusy] = useState(false)

  const load = useCallback(async () => {
    if (!token) return
    setError(null)
    try {
      setEvents(await searchEvents(token, {}))
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Could not load events'
      setError(message)
      toast.push(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [token, toast])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (event: EventItem) => {
    setEditing(event)
    setFormOpen(true)
  }

  const submitForm = async (input: EventInput) => {
    if (!token) return
    setSaving(true)
    try {
      if (editing) {
        await updateEvent(token, editing.id, {
          code: input.code,
          name: input.name,
          venue: input.venue,
          category: input.category,
          dateTime: input.dateTime,
          ticketPrice: input.ticketPrice,
        })
        toast.push('Event updated', 'success')
      } else {
        await createEvent(token, input)
        toast.push('Event created', 'success')
      }
      setFormOpen(false)
      await load()
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not save event', 'error')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!token || !deleting) return
    setDeleteBusy(true)
    try {
      await deleteEvent(token, deleting.id)
      toast.push('Event deleted', 'success')
      setDeleting(null)
      await load()
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not delete event', 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  const confirmAddSeats = async () => {
    if (!token || !seatTarget) return
    const amount = Number(seatAmount)
    if (!Number.isInteger(amount) || amount <= 0) {
      setSeatError('Enter a positive whole number')
      return
    }
    setSeatBusy(true)
    setSeatError(null)
    try {
      await addSeats(token, seatTarget.id, amount)
      toast.push(`${amount} seats added to ${seatTarget.name}`, 'success')
      setSeatTarget(null)
      await load()
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Could not add seats'
      setSeatError(message)
      toast.push(message, 'error')
    } finally {
      setSeatBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <section className="tixora-glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Admin panel</h1>
          <p className="mt-1 text-sm text-[#C7E6E4]">Manage events and seat inventory.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="tixora-cta-btn rounded-xl px-4 py-2 text-sm font-bold"
        >
          + New event
        </button>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => { setLoading(true); void load() }} />}

      {loading ? (
        <div className="tixora-glass-panel h-64 animate-pulse rounded-2xl" aria-hidden="true" />
      ) : events.length === 0 ? (
        <EmptyState title="No events yet" message="Create your first event to start selling tickets." />
      ) : (
        <div className="tixora-glass-panel overflow-x-auto rounded-2xl">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#071820]/70 text-left text-xs uppercase tracking-wide text-[#9CC7C4]">
              <tr>
                <th scope="col" className="px-4 py-3">Event</th>
                <th scope="col" className="px-4 py-3">When</th>
                <th scope="col" className="px-4 py-3">Venue</th>
                <th scope="col" className="px-4 py-3 text-right">Price</th>
                <th scope="col" className="px-4 py-3 text-right">Seats</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {events.map((event) => (
                <tr key={event.id} className="transition hover:bg-white/5">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{event.name}</p>
                    <p className="text-xs text-[#9CC7C4]">
                      {event.code} · {categoryLabel(event.category)}
                    </p>
                  </td>
                  <td className={`px-4 py-3 ${hasStarted(event.dateTime) ? 'text-[#7DA8A6]' : 'text-[#C7E6E4]'}`}>
                    {formatDateTime(event.dateTime)}
                  </td>
                  <td className="px-4 py-3 text-[#C7E6E4]">{event.venue}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#FAFFB2]">
                    {formatMoney(event.ticketPrice)}
                  </td>
                  <td className={`px-4 py-3 text-right font-semibold ${event.seatsAvailable === 0 ? 'text-rose-300' : event.seatsAvailable < 20 ? 'text-amber-300' : 'text-[#A9F5EE]'}`}>
                    {event.seatsAvailable}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSeatTarget(event)
                          setSeatAmount('10')
                          setSeatError(null)
                        }}
                        className="rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-[#F2FCFB] transition hover:bg-white/20"
                      >
                        Add seats
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(event)}
                        className="rounded-xl border border-[#6CE7DD]/40 bg-[#6CE7DD]/10 px-2.5 py-1.5 text-xs font-medium text-[#A9F5EE] transition hover:bg-[#6CE7DD]/20"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(event)}
                        className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? `Edit ${editing.name}` : 'Create event'}
        onClose={() => setFormOpen(false)}
      >
        <EventForm
          initial={editing}
          submitting={saving}
          onSubmit={submitForm}
          onCancel={() => setFormOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete event?"
        message={
          deleting
            ? `Are you sure you want to delete "${deleting.name}"? This cannot be undone. Events with bookings cannot be deleted.`
            : ''
        }
        confirmLabel="Yes, delete event"
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />

      <Modal
        open={seatTarget !== null}
        title={seatTarget ? `Add seats · ${seatTarget.name}` : 'Add seats'}
        onClose={() => setSeatTarget(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSeatTarget(null)}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-[#C7E6E4] transition hover:bg-white/15 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmAddSeats}
              disabled={seatBusy}
              className="tixora-cta-btn rounded-xl px-4 py-2 text-sm font-bold"
            >
              {seatBusy ? 'Adding…' : 'Add seats'}
            </button>
          </>
        }
      >
        <p className="text-sm text-[#C7E6E4]">
          Currently {seatTarget?.seatsAvailable ?? 0} seats available.
        </p>
        <Field
          label="Seats to add"
          type="number"
          min={1}
          step={1}
          value={seatAmount}
          onChange={(event) => setSeatAmount(event.target.value)}
          error={seatError ?? undefined}
        />
      </Modal>
    </div>
  )
}
