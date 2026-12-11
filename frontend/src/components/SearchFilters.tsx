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
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch({
      q: query.trim(),
      category,
      from: from ? `${from}T00:00:00Z` : '',
      to: to ? `${to}T23:59:59Z` : '',
    })
  }

  const reset = () => {
    setQuery('')
    setCategory('')
    setFrom('')
    setTo('')
    onReset()
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Search events"
      aria-busy={busy}
      className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/80 via-slate-900/50 to-slate-900/30 p-5 shadow-xl shadow-slate-950/20"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent"
      />

      <div className="mb-4">
        <h2 className="text-sm font-semibold tracking-wide text-white">Find events</h2>
        <p className="mt-1 text-xs text-slate-400">
          Search by event name or venue, then narrow it down by category and date.
        </p>
      </div>

      <div className="space-y-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <label
              htmlFor="event-search"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Name or venue
            </label>
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              >
                <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="m13.5 13.5 4 4"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <input
                id="event-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Try “Rock”, “Arena” or “Conference”"
                className="w-full rounded-lg border border-slate-700 bg-slate-950/60 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
          </div>

          <SelectField
            label="Category"
            value={category}
            onChange={setCategory}
            options={categories}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            id="from-date"
            label="From date"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Field
            id="to-date"
            label="To date"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Leave the dates empty to include any date.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reset}
            className="flex-1 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 sm:flex-none"
          >
            Reset
          </button>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:shadow-none sm:flex-none"
          >
            {busy ? 'Searching…' : 'Apply filters'}
          </button>
        </div>
      </div>
    </form>
  )
}
