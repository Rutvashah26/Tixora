import { useCallback, useEffect, useState } from 'react'
import { CalendarPlus, Pencil, Plus, Trash2 } from 'lucide-react'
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

const adminCategories = [
  { value: '', label: 'All' },
  { value: 'concert', label: 'Concerts' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Movies' },
  { value: 'conference', label: 'Conferences' },
  { value: 'comedy', label: 'Comedy' },
  { value: 'festival', label: 'Festivals' },
  { value: 'exhibition', label: 'Exhibitions' },
]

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
  const [adminCategory, setAdminCategory] = useState('')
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

  const visibleEvents = adminCategory
    ? events.filter((event) => event.category === adminCategory)
    : events
  const totalSeats = events.reduce((sum, event) => sum + event.seatsAvailable, 0)
  const lowSeatEvents = events.filter((event) => event.seatsAvailable > 0 && event.seatsAvailable < 20)

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-10 sm:px-6">
      <section className="glass-panel flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9a94a6]">
            Control room
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#141418] sm:text-3xl">
            Admin <span className="font-editorial italic font-normal">panel</span>
          </h1>
          <p className="mt-1 text-sm text-[#6c6a75]">Manage events and seat inventory.</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          New event
        </button>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass-card p-4">
          <p className="text-xs uppercase tracking-wide text-[#9a94a6]">Events</p>
          <p className="mt-1 text-2xl font-semibold text-[#141418]">{events.length}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs uppercase tracking-wide text-[#9a94a6]">Seats available</p>
          <p className="mt-1 text-2xl font-semibold text-[#141418]">{totalSeats}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs uppercase tracking-wide text-[#9a94a6]">Low inventory</p>
          <p className="mt-1 text-2xl font-semibold text-amber-600">{lowSeatEvents.length}</p>
        </div>
      </div>

      <div
        className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter events by category"
      >
        {adminCategories.map(({ value, label }) => {
          const active = adminCategory === value
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => setAdminCategory(value)}
              className={`category-chip ${active ? 'category-chip-active' : 'category-chip-idle'}`}
            >
              {label}
            </button>
          )
        })}
      </div>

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
        <div className="glass-panel h-64 animate-pulse" aria-hidden="true" />
      ) : events.length === 0 ? (
        <EmptyState
          title="No events yet"
          message="Create your first event to start selling tickets."
        />
      ) : visibleEvents.length === 0 ? (
        <EmptyState
          title="No events in this category"
          message="Try a different category, or show all events."
          action={
            <button type="button" onClick={() => setAdminCategory('')} className="btn-ghost">
              Show all events
            </button>
          }
        />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="min-w-full divide-y divide-black/8 text-sm">
            <thead className="bg-[#faf8f9] text-left text-[11px] uppercase tracking-wide text-[#8b8695]">
              <tr>
                <th scope="col" className="px-4 py-3">Event</th>
                <th scope="col" className="px-4 py-3">When</th>
                <th scope="col" className="px-4 py-3">Venue</th>
                <th scope="col" className="px-4 py-3 text-right">Price</th>
                <th scope="col" className="px-4 py-3 text-right">Seats</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/8">
              {visibleEvents.map((event) => (
                <tr key={event.id} className="transition hover:bg-black/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#141418]">{event.name}</p>
                    <p className="font-mono text-[11px] text-[#9a94a6]">
                      {event.code} · {categoryLabel(event.category)}
                    </p>
                  </td>
                  <td
                    className={`px-4 py-3 ${hasStarted(event.dateTime) ? 'text-[#b3aebd]' : 'text-[#4b4654]'}`}
                  >
                    {formatDateTime(event.dateTime)}
                  </td>
                  <td className="px-4 py-3 text-[#4b4654]">{event.venue}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#2c2a32]">
                    {formatMoney(event.ticketPrice)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      event.seatsAvailable === 0
                        ? 'text-rose-600'
                        : event.seatsAvailable < 20
                          ? 'text-amber-600'
                          : 'text-[#2c2a32]'
                    }`}
                  >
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
                        className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4b4654] shadow-xs transition hover:border-black/20 hover:text-[#111115]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(event)}
                        className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-[#f4f1fb] px-2.5 py-1.5 text-xs font-medium text-[#4b387a] transition hover:bg-[#ebe5f7]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(event)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
            <button type="button" onClick={() => setSeatTarget(null)} className="btn-ghost">
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmAddSeats}
              disabled={seatBusy}
              className="btn-primary"
            >
              {seatBusy ? 'Adding…' : 'Add seats'}
            </button>
          </>
        }
      >
        <p className="text-sm text-[#6c6a75]">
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
