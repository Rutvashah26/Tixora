import { useEffect, useId, useState } from 'react'
import { Minus, Plus } from 'lucide-react'

interface TicketStepperProps {
  value: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
}

export default function TicketStepper({
  value,
  max,
  disabled = false,
  onChange,
}: TicketStepperProps) {
  const inputId = useId()
  const [text, setText] = useState(String(value))
  const safeMax = Math.max(1, max)

  useEffect(() => {
    setText(String(value))
  }, [value])

  const clamp = (next: number) => Math.min(Math.max(Math.trunc(next), 1), safeMax)

  const commit = (next: number) => {
    const clamped = clamp(next)
    setText(String(clamped))
    onChange(clamped)
  }

  const change = (raw: string) => {
    if (!/^\d*$/.test(raw)) return
    setText(raw)
    const parsed = Number.parseInt(raw, 10)
    if (Number.isInteger(parsed) && parsed >= 1) {
      onChange(clamp(parsed))
    }
  }

  return (
    <div>
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Remove one ticket"
          onClick={() => commit(value - 1)}
          disabled={disabled || value <= 1}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-[#3b3844] transition hover:bg-[#f6f2ef] disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        <label className="sr-only" htmlFor={inputId}>
          Number of tickets
        </label>
        <input
          id={inputId}
          type="number"
          min={1}
          max={safeMax}
          inputMode="numeric"
          value={text}
          onChange={(input) => change(input.target.value)}
          onFocus={(input) => input.currentTarget.select()}
          onClick={(input) => input.currentTarget.select()}
          onBlur={() => {
            const parsed = Number.parseInt(text, 10)
            commit(Number.isFinite(parsed) ? parsed : 1)
          }}
          disabled={disabled}
          className="field-input w-24 py-2.5 text-center text-lg font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label="Add one ticket"
          onClick={() => commit(value + 1)}
          disabled={disabled || value >= safeMax}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-[#3b3844] transition hover:bg-[#f6f2ef] disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-[#7c7885]">
        Type any number, or use − / + to adjust.
      </p>
    </div>
  )
}
