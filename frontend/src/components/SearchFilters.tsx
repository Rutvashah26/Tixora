import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeftRight,
  Drama,
  Images,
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
  { value: 'theatre', label: 'Movies', icon: Drama },
  { value: 'conference', label: 'Conference', icon: Presentation },
  { value: 'comedy', label: 'Comedy', icon: Mic },
  { value: 'festival', label: 'Festival', icon: Tent },
  { value: 'exhibition', label: 'Exhibition', icon: Images },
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
    <div className="space-y-3">
      {/* Top micro-row: Category pills + Availability toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map(({ value, label, icon: Icon }) => {
            const active = category === value
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() => chooseCategory(value)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[#111115] text-white shadow-sm'
                    : 'text-[#5c5866] hover:bg-white/70 hover:text-[#111115]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                {label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-0.5 rounded-full bg-white/70 p-0.5 ring-1 ring-black/5">
          <button
            type="button"
            aria-pressed={!availableOnly}
            onClick={() => chooseAvailability(false)}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              !availableOnly
                ? 'bg-white text-[#141418] shadow-xs'
                : 'text-[#5d5a66] hover:text-[#141418]'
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
                ? 'bg-[#111115] text-white shadow-xs'
                : 'text-[#5d5a66] hover:text-[#141418]'
            }`}
          >
            Available only
          </button>
        </div>
      </div>

      {/* Connected Pill Search Bar + Black Search CTA */}
      <form
        onSubmit={submit}
        aria-label="Search events"
        aria-busy={busy}
        className="flex flex-col gap-2 lg:flex-row lg:items-stretch"
      >
        <div className="relative flex flex-1 flex-col gap-2 sm:flex-row lg:items-stretch">
          {/* Left Pill: Name or venue */}
          <div className="search-pill-shadow flex flex-1 flex-col justify-center rounded-2xl border border-white bg-white/95 px-5 py-3 text-left backdrop-blur">
            <label
              htmlFor="event-search"
              className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8b8694]"
            >
              Name or venue
            </label>
            <div className="relative mt-0.5 flex items-center">
              <Search className="pointer-events-none mr-2 h-3.5 w-3.5 shrink-0 text-[#8b8694]" />
              <input
                id="event-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rock, arena, conference…"
                className="w-full bg-transparent text-[15px] font-semibold tracking-[-0.01em] text-[#141418] placeholder:font-normal placeholder:text-[#a6a2ae] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
          </div>

          {/* Center circular bridge icon */}
          <button
            type="button"
            onClick={() => setQuery('')}
            title="Clear search text"
            aria-label="Clear search text"
            className="absolute left-[38%] top-1/2 z-10 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-[#fdfbfa] text-[#4c4956] shadow-[0_8px_20px_-8px_rgba(30,20,40,0.32)] transition hover:bg-white hover:text-[#111115] lg:flex"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          {/* Right Pill: Dates & Price Range */}
          <div className="search-pill-shadow grid flex-[1.7] grid-cols-2 items-start gap-x-4 gap-y-2 rounded-2xl border border-white bg-white/95 px-5 py-3 backdrop-blur sm:grid-cols-4 lg:pl-7">
            <Field
              id="from-date"
              label="From date"
              labelClassName="text-[10px] font-medium text-[#8b8694]"
              type="date"
              min={today}
              value={from}
              onChange={(event) => changeFrom(event.target.value)}
              className="border-0 bg-transparent px-0 py-0.5 text-[13px] font-semibold focus:bg-transparent focus:ring-0"
            />
            <Field
              id="to-date"
              label="To date"
              labelClassName="text-[10px] font-medium text-[#8b8694]"
              type="date"
              min={minTo}
              value={to}
              onChange={(event) => changeTo(event.target.value)}
              className="border-0 bg-transparent px-0 py-0.5 text-[13px] font-semibold focus:bg-transparent focus:ring-0"
            />
            <Field
              id="min-price"
              label="Min price"
              labelClassName="text-[10px] font-medium text-[#8b8694]"
              type="number"
              min={0}
              step={1}
              inputMode="decimal"
              placeholder="Any"
              value={minPrice}
              onChange={(event) => changeMinPrice(event.target.value)}
              className="border-0 bg-transparent px-0 py-0.5 text-[13px] font-semibold focus:bg-transparent focus:ring-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <Field
              id="max-price"
              label="Max price"
              labelClassName="text-[10px] font-medium text-[#8b8694]"
              type="number"
              min={0}
              step={1}
              inputMode="decimal"
              placeholder="Any"
              value={maxPrice}
              onChange={(event) => changeMaxPrice(event.target.value)}
              className="border-0 bg-transparent px-0 py-0.5 text-[13px] font-semibold focus:bg-transparent focus:ring-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </div>
        </div>

        {/* Black Search CTA */}
        <div className="flex items-stretch">
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-2xl bg-[#111115] px-10 py-3.5 text-sm font-semibold text-white shadow-[0_18px_34px_-18px_rgba(17,17,21,0.7)] transition hover:bg-[#23232a] disabled:cursor-not-allowed disabled:bg-[#cfcbd4] disabled:text-white/80 disabled:shadow-none lg:flex-none"
          >
            {busy ? 'Searching…' : 'Search'}
          </button>
        </div>
      </form>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium text-[#5d5a66] transition hover:bg-white/70 hover:text-[#111115]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
        {typeof count === 'number' && (
          <span className="rounded-full border border-black/8 bg-white/80 px-3 py-1 text-xs font-medium text-[#4a4752]">
            Showing {count} event{count === 1 ? '' : 's'}
          </span>
        )}
      </div>
    </div>
  )
}
