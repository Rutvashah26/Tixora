import { Armchair } from 'lucide-react'
import { seatShortLabel, type SeatRow, type SeatTemplate } from '../../lib/seatTemplates'

function groups(row: SeatRow): string[][] {
  let index = 0
  return row.widths.map((width) => {
    const seats = row.seats.slice(index, index + width)
    index += width
    return seats
  })
}

interface SeatPickerProps {
  template: SeatTemplate
  soldSeats: string[]
  selectedSeats: string[]
  full: boolean
  submitting: boolean
  onToggle: (seat: string) => void
}

/** Light, screen-first seat map shared by cinema and comedy bookings. */
export default function SeatPicker({
  template,
  soldSeats,
  selectedSeats,
  full,
  submitting,
  onToggle,
}: SeatPickerProps) {
  const sold = new Set(soldSeats)

  return (
    <div className="rounded-2xl border border-black/8 bg-[#faf7f4] p-3 sm:p-5">
      <div className="mx-auto w-4/5 rounded-t-[100%] border-t-2 border-[#b7aecb] bg-gradient-to-b from-[#efe9f5] to-transparent pb-1.5 pt-2 text-center text-[10px] font-semibold uppercase tracking-[0.34em] text-[#6b6178]">
        {template.stageLabel}
      </div>

      <div className="mt-5 space-y-5 overflow-x-auto pb-1">
        {template.sections.map((section) => (
          <section key={section.id} className="min-w-max">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a8494]">
                {section.label}
              </h4>
              {section.id === 'front-row' && template.crowdWorkZone && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700">
                  Crowd Work Zone
                </span>
              )}
            </div>

            <div className="mt-2 space-y-1.5">
              {section.rows.map((seatRow) => (
                <div key={seatRow.id} className="flex items-center justify-center gap-2">
                  <span className="w-12 shrink-0 whitespace-nowrap text-right font-mono text-[10px] uppercase text-[#a09aab]">
                    {seatRow.label}
                  </span>
                  <div className="flex flex-nowrap items-center justify-center gap-1.5">
                    {groups(seatRow).map((group, groupIndex) => (
                      <div key={groupIndex} className="flex gap-1.5">
                        {group.map((seat) => {
                          const selected = selectedSeats.includes(seat)
                          const isSold = sold.has(seat)
                          const best = seatRow.bestSeats.includes(seat)
                          const disabled = isSold || (!selected && full)
                          const tone = selected
                            ? 'border-[#111115] bg-[#111115] text-white shadow-sm'
                            : isSold
                              ? 'border-[#e6e2e9] bg-[#e6e2e9] text-[#b6b0bd]'
                              : best
                                ? 'border-[#d6cfe2] border-t-[3px] border-t-amber-400 bg-white text-[#3b3844] hover:border-[#8f84a8]'
                                : 'border-[#d6cfe2] bg-white text-[#4b4654] hover:border-[#8f84a8] hover:bg-[#fdfbf9]'
                          return (
                            <button
                              key={seat}
                              type="button"
                              aria-label={`Seat ${seat}`}
                              aria-pressed={selected}
                              title={isSold ? 'Sold' : best ? 'Best view' : seat}
                              disabled={disabled || submitting}
                              onClick={() => onToggle(seat)}
                              className={`h-8 w-8 rounded-t-lg border text-[10px] font-semibold tabular-nums transition sm:h-9 sm:w-9 ${tone} disabled:cursor-not-allowed`}
                            >
                              {seatShortLabel(seat)}
                            </button>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-black/8 pt-3 text-[10px] text-[#7c7885]">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-t border border-[#d6cfe2] bg-white" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-t border border-[#d6cfe2] border-t-[3px] border-t-amber-400 bg-white" />{' '}
          Best view
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-t border border-[#111115] bg-[#111115]" /> Selected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-t border border-[#e6e2e9] bg-[#e6e2e9]" /> Sold
        </span>
      </div>
    </div>
  )
}

export function SelectedSeatsNote({ seats }: { seats: string[] }) {
  if (seats.length === 0) return null
  return (
    <p className="rounded-xl border border-black/8 bg-[#f6f2ef] px-3 py-2 text-xs font-medium text-[#4b4654]">
      <Armchair className="mr-1 inline h-3.5 w-3.5" />
      Selected seats: {seats.join(', ')}
    </p>
  )
}
