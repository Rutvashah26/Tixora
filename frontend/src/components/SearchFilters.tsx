import { useState, type FormEvent } from 'react'
import { Field, SelectField } from './Field'
import { todayLocalDate } from '../lib/format'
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
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')

  const today = todayLocalDate()
  const minTo = from && from > today ? from : today

  const changeFrom = (value: string) => {
    setFrom(value)
    if (value && to && to < value) setTo(value)
  }

  const changeTo = (value: string) => {
    setTo(value && value < minTo ? minTo : value)
  }

  const changeMinPrice = (value: string) => {
    setMinPrice(value)
    if (value && maxPrice && Number(maxPrice) < Number(value)) setMaxPrice(value)
  }

  const changeMaxPrice = (value: string) => {
    setMaxPrice(value)
    if (value && minPrice && Number(value) < Number(minPrice)) setMinPrice(value)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch({
      q: query.trim(),
      category,
      from: from ? `${from}T00:00:00Z` : '',
      to: to ? `${to}T23:59:59Z` : '',
      minPrice: minPrice.trim(),
      maxPrice: maxPrice.trim(),
    })
  }

  const reset = () => {
    setQuery('')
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
      aria-label="Search events"
      aria-busy={busy}
      className="tixora-glass-panel rounded-2xl p-4 sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="space-y-1.5">
          <label htmlFor="event-search" className="block text-sm font-medium text-[#E2F2F1]">
            Name or venue
          </label>
          <div className="relative">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7DA8A6]"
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
              placeholder="Rock, Arena, Conference…"
              className="w-full rounded-xl border border-white/15 bg-[#071820]/80 py-2 pl-8 pr-3 text-sm text-white placeholder:text-[#7DA8A6] focus:border-[#6CE7DD] focus:ring-2 focus:ring-[#6CE7DD]/25 [&::-webkit-search-cancel-button]:hidden"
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

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          id="from-date"
          label="From date"
          type="date"
          min={today}
          value={from}
          onChange={(event) => changeFrom(event.target.value)}
          className="[&::-webkit-calendar-picker-indicator]:h-3.5 [&::-webkit-calendar-picker-indicator]:w-3.5 [&::-webkit-calendar-picker-indicator]:opacity-60"
        />
        <Field
          id="to-date"
          label="To date"
          type="date"
          min={minTo}
          value={to}
          onChange={(event) => changeTo(event.target.value)}
          className="[&::-webkit-calendar-picker-indicator]:h-3.5 [&::-webkit-calendar-picker-indicator]:w-3.5 [&::-webkit-calendar-picker-indicator]:opacity-60"
        />
        <Field
          id="min-price"
          label="Min price"
          type="number"
          min={0}
          step={1}
          inputMode="decimal"
          placeholder="Any"
          value={minPrice}
          onChange={(event) => changeMinPrice(event.target.value)}
          className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <Field
          id="max-price"
          label="Max price"
          type="number"
          min={0}
          step={1}
          inputMode="decimal"
          placeholder="Any"
          value={maxPrice}
          onChange={(event) => changeMaxPrice(event.target.value)}
          className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </div>

      <div className="mt-4 flex gap-2 sm:justify-end">
        <button
          type="button"
          onClick={reset}
          className="flex-1 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-[#C7E6E4] transition hover:bg-white/15 hover:text-white sm:flex-none"
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={busy}
          className="tixora-cta-btn flex-1 rounded-xl px-4 py-2 text-sm font-bold sm:flex-none"
        >
          {busy ? 'Searching…' : 'Apply filters'}
        </button>
      </div>
    </form>
  )
}
