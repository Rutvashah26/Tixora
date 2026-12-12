import { X } from 'lucide-react'
import { seatShortLabel, seatTemplateFor } from '../lib/seatTemplates'
import type { Category } from '../api/types'

interface SeatPickerProps {
  category: Category
  selected: string[]
  maxSeats: number
  disabled?: boolean
  onChange: (seats: string[]) => void
}

export default function SeatPicker({
  category,
  selected,
  maxSeats,
  disabled = false,
  onChange,
}: SeatPickerProps) {
  const template = seatTemplateFor(category)
  const isSelected = (seat: string) => selected.includes(seat)
  const isFull = selected.length >= maxSeats

  const toggle = (seat: string) => {
    onChange(
      isSelected(seat)
        ? selected.filter((item) => item !== seat)
        : [...selected, seat],
    )
  }

  return (
    <section
      aria-label={`${template.title} seat map`}
      className="rounded-xl border border-white/10 bg-slate-950/50 p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{template.title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{template.description}</p>
        </div>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <X className="h-3 w-3" />
            Clear seats
          </button>
        )}
      </div>

      <div className="mt-3 max-h-52 space-y-3 overflow-y-auto pr-1">
        {template.sections.map((section) => (
          <div key={section.id}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {section.label}
            </p>
            <div className="mt-1.5 grid grid-cols-6 gap-1.5">
              {section.seats.map((seat) => {
                const active = isSelected(seat)
                const unavailable = disabled || (isFull && !active)
                return (
                  <button
                    key={seat}
                    type="button"
                    aria-label={`Seat ${seat}`}
                    aria-pressed={active}
                    disabled={unavailable}
                    onClick={() => toggle(seat)}
                    className={`h-8 rounded-lg border text-[11px] font-semibold tabular-nums transition ${
                      active
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950 shadow shadow-cyan-500/30'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                    } disabled:cursor-not-allowed disabled:opacity-35`}
                  >
                    {seatShortLabel(seat)}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-2 text-[11px] text-slate-500">
        {selected.length} of {maxSeats} seat{maxSeats === 1 ? '' : 's'} selected
      </p>
    </section>
  )
}
