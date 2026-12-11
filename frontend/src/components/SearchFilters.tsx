import { useState, type FormEvent } from 'react'
import { Field, SelectField } from './Field'
import type { EventFilters } from '../api/types'

const categories = [
  { value: '', label: 'Any category' },
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
]

export default function SearchFilters({
  onSearch,
  onReset,
  busy,
}: {
  onSearch: (filters: EventFilters) => void
  onReset: () => void
  busy: boolean
}) {
  const [name, setName] = useState('')
  const [venue, setVenue] = useState('')
  const [category, setCategory] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch({
      name: name.trim(),
      venue: venue.trim(),
      category,
      from: from ? `${from}T00:00:00Z` : '',
      to: to ? `${to}T23:59:59Z` : '',
      minPrice: minPrice === '' ? '' : String(Number(minPrice)),
      maxPrice: maxPrice === '' ? '' : String(Number(maxPrice)),
    })
  }

  const reset = () => {
    setName('')
    setVenue('')
    setCategory('')
    setFrom('')
    setTo('')
    setMinPrice('')
    setMaxPrice('')
    onReset()
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:p-5"
      aria-label="Search events"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rock…" />
        <Field
          label="Venue"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="Arena…"
        />
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={categories}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Field label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Field
          label="Min price"
          type="number"
          min={0}
          step="0.01"
          value={minPrice}
          onChange={(e) => setMinPrice(e.target.value)}
        />
        <Field
          label="Max price"
          type="number"
          min={0}
          step="0.01"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
        />
        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:bg-slate-700"
          >
            {busy ? 'Searching…' : 'Apply filters'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            Reset
          </button>
        </div>
      </div>
    </form>
  )
}
