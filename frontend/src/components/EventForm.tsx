import { useState, type FormEvent } from 'react'
import { Field, SelectField } from './Field'
import type { Category, EventInput, EventItem } from '../api/types'
import { fromLocalInputValue, toLocalInputValue } from '../lib/format'

const categoryOptions = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
]

function defaultDateTime(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  tomorrow.setHours(19, 0, 0, 0)
  return toLocalInputValue(tomorrow.toISOString())
}

export default function EventForm({
  initial,
  submitting,
  onSubmit,
  onCancel,
}: {
  initial: EventItem | null
  submitting: boolean
  onSubmit: (input: EventInput) => void
  onCancel: () => void
}) {
  const editing = initial !== null
  const [code, setCode] = useState(initial?.code ?? '')
  const [name, setName] = useState(initial?.name ?? '')
  const [venue, setVenue] = useState(initial?.venue ?? '')
  const [category, setCategory] = useState<Category>(initial?.category ?? 'concert')
  const [dateTime, setDateTime] = useState(
    initial ? toLocalInputValue(initial.dateTime) : defaultDateTime(),
  )
  const [price, setPrice] = useState(initial ? String(initial.ticketPrice) : '50')
  const [seats, setSeats] = useState(initial ? String(initial.seatsAvailable) : '100')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!code.trim()) nextErrors.code = 'Code is required'
    if (!name.trim()) nextErrors.name = 'Name is required'
    if (!venue.trim()) nextErrors.venue = 'Venue is required'
    if (!dateTime) nextErrors.dateTime = 'Date and time are required'
    const priceValue = Number(price)
    if (!Number.isFinite(priceValue) || priceValue < 0) nextErrors.price = 'Enter a price of 0 or more'
    const seatsValue = Number(seats)
    if (!editing && (!Number.isInteger(seatsValue) || seatsValue < 0)) {
      nextErrors.seats = 'Enter a whole number of seats'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    onSubmit({
      code: code.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      dateTime: fromLocalInputValue(dateTime),
      ticketPrice: priceValue,
      seatsAvailable: seatsValue,
    })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Event code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          error={errors.code}
          placeholder="EVT-001"
        />
        <Field
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
        />
        <Field
          label="Venue"
          value={venue}
          onChange={(event) => setVenue(event.target.value)}
          error={errors.venue}
        />
        <SelectField
          label="Category"
          value={category}
          onChange={(value) => setCategory(value as Category)}
          options={categoryOptions}
        />
        <Field
          label="Date and time"
          type="datetime-local"
          value={dateTime}
          onChange={(event) => setDateTime(event.target.value)}
          error={errors.dateTime}
        />
        <Field
          label="Ticket price (USD)"
          type="number"
          min={0}
          step="0.01"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          error={errors.price}
        />
        {!editing && (
          <Field
            label="Seats available"
            type="number"
            min={0}
            step={1}
            value={seats}
            onChange={(event) => setSeats(event.target.value)}
            error={errors.seats}
          />
        )}
      </div>

      {editing && (
        <p className="text-xs text-slate-500">
          Use “Add seats” from the event list to increase inventory; existing seats are preserved.
        </p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:bg-slate-700"
        >
          {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create event'}
        </button>
      </div>
    </form>
  )
}
