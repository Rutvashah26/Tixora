import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Drama,
  LayoutGrid,
  Mic,
  Music2,
  Presentation,
  RotateCcw,
  Search,
  Tent,
  Trophy,
} from 'lucide-react'
import { Field } from './Field'
import { todayLocalDate } from '../lib/format'
import type { EventFilters } from '../api/types'

const categories = [
  { value: '', label: 'All', icon: LayoutGrid },
  { value: 'concert', label: 'Concert', icon: Music2 },
  { value: 'sports', label: 'Sports', icon: Trophy },
  { value: 'theatre', label: 'Theatre', icon: Drama },
  { value: 'conference', label: 'Conference', icon: Presentation },
  { value: 'comedy', label: 'Comedy', icon: Mic },
  { value: 'festival', label: 'Festival', icon: Tent },
]

export default function SearchFilters({
  onSearch,
  onReset,
  busy,
  initialCategory = '',
  onAvailabilityChange,
  count,
}: {
  onSearch: (filters: EventFilters) => void
  onReset: () => void
  busy: boolean
  initialCategory?: string
  onAvailabilityChange?: (availableOnly: boolean) => void
  count?: number
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(initialCategory)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const firstRender = useRef(true)

  const today = todayLocalDate()
  const minTo = from && from > today ? from : today

  const buildFilters = (overrides: Partial<EventFilters> = {}): EventFilters => ({
    q: query.trim(),
    category,
    from: from ? `${from}T00:00:00Z` : '',
    to: to ? `${to}T23:59:59Z` : '',
    minPrice: minPrice.trim(),
    maxPrice: maxPrice.trim(),
    ...overrides,
  })

  // Live search: typing a name or venue (or changing any filter) refreshes
  // results after a short pause, without waiting for the Search button.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const timer = setTimeout(() => onSearch(buildFilters()), 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, from, to, minPrice, maxPrice])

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

  const chooseCategory = (value: string) => {
    setCategory(value)
    onSearch(buildFilters({ category: value }))
  }

  const chooseAvailability = (value: boolean) => {
    setAvailableOnly(value)
    onAvailabilityChange?.(value)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch(buildFilters())
  }

  const reset = () => {
    setQuery('')
    setCategory('')
    setFrom('')
    setTo('')
    setMinPrice('')
    setMaxPrice('')
    setAvailableOnly(false)
    onAvailabilityChange?.(false)
    onReset()
  }

  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex gap-1 overflow-x-auto border-b border-white/10 bg-white/[0.03] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categories.map(({ value, label, icon: Icon }) => {
          const active = category === value
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => chooseCategory(value)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2} />
              {label}
            </button>
          )
        })}
      </div>

      <form
        onSubmit={submit}
        aria-label="Search events"
        aria-busy={busy}
        className="p-4 sm:p-5"
      >
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.7fr)_repeat(2,minmax(0,1fr))_minmax(0,0.8fr)_minmax(0,0.8fr)_auto]">
          <div className="space-y-1.5">
            <label
              htmlFor="event-search"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-400"
            >
              Name or venue
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="event-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rock, arena, conference…"
                className="field-input pl-9 [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
          </div>

          <Field
            id="from-date"
            label="From date"
            type="date"
            min={today}
            value={from}
            onChange={(event) => changeFrom(event.target.value)}
            className="[color-scheme:dark]"
          />
          <Field
            id="to-date"
            label="To date"
            type="date"
            min={minTo}
            value={to}
            onChange={(event) => changeTo(event.target.value)}
            className="[color-scheme:dark]"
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

          <div className="flex items-end gap-2 lg:flex-col lg:items-stretch">
            <button type="submit" disabled={busy} className="btn-primary flex-1 lg:flex-none">
              <Search className="h-4 w-4" />
              {busy ? 'Searching…' : 'Search'}
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-400 transition hover:text-white lg:w-full"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={!availableOnly}
              onClick={() => chooseAvailability(false)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                !availableOnly
                  ? 'bg-white/10 text-white'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              All events
            </button>
            <button
              type="button"
              aria-pressed={availableOnly}
              onClick={() => chooseAvailability(true)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                availableOnly
                  ? 'bg-cyan-400/15 text-cyan-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Available only
            </button>
          </div>
          {typeof count === 'number' && (
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-300">
              Showing {count} event{count === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </form>
    </div>
  )
}
