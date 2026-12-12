import { useState } from 'react'
import BookingActions from './BookingActions'
import TicketStepper from './TicketStepper'
import type { BookingMetadata, EventAvailability, EventItem } from '../../api/types'

interface StandardBookingModalProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

const FALLBACK_PASSES = [
  { id: 'general', label: 'General Delegate' },
  { id: 'keynote', label: 'Keynote + Workshops' },
  { id: 'student', label: 'Student Pass' },
]

export default function StandardBookingModal({
  event,
  availability,
  submitting,
  onConfirm,
}: StandardBookingModalProps) {
  const conference = event.category === 'conference'
  const passes =
    availability.passTypes.length > 0 ? availability.passTypes : FALLBACK_PASSES

  const [passType, setPassType] = useState<string | null>(null)
  const [attendeeName, setAttendeeName] = useState('')
  const [organization, setOrganization] = useState('')
  const [note, setNote] = useState('')
  const [tickets, setTickets] = useState(1)

  const cap = Math.min(
    conference ? 20 : event.seatsAvailable,
    availability.seatsAvailable,
  )
  const max = Math.max(1, cap)
  const safeTickets = Math.min(tickets, max)

  const passLabel = passes.find((item) => item.id === passType)?.label
  const missingPass = conference && !passType
  const missingAttendee = conference && attendeeName.trim().length === 0
  const hint = missingPass
    ? 'Choose a pass to continue'
    : missingAttendee
      ? 'Enter the attendee name to continue'
      : null

  const confirm = () => {
    if (conference) {
      onConfirm(safeTickets, {
        template: event.category,
        passType: passType!,
        attendeeName: attendeeName.trim(),
        ...(organization.trim() ? { organization: organization.trim() } : {}),
      })
      return
    }
    onConfirm(safeTickets, {
      template: event.category,
      ...(note.trim() ? { note: note.trim() } : {}),
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-white">
          {conference ? 'Conference passes' : 'General admission'}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {conference
            ? 'Pick a pass and tell us who is attending.'
            : 'Choose a quantity and add an optional note for the organiser.'}
        </p>
      </div>

      {conference ? (
        <>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Pass type
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {passes.map((pass) => {
                const active = pass.id === passType
                return (
                  <button
                    key={pass.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPassType(pass.id)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'border-cyan-300 bg-cyan-400/10 text-cyan-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/40'
                    }`}
                  >
                    {pass.label}
                  </button>
                )
              })}
            </div>
            {passLabel && (
              <p className="mt-2 text-[11px] text-slate-500">Selected: {passLabel}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Attendee name
              </span>
              <input
                type="text"
                value={attendeeName}
                onChange={(input) => setAttendeeName(input.target.value)}
                placeholder="Ada Lovelace"
                className="field-input"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Organization (optional)
              </span>
              <input
                type="text"
                value={organization}
                onChange={(input) => setOrganization(input.target.value)}
                placeholder="Analytical Engines"
                className="field-input"
              />
            </label>
          </div>
        </>
      ) : (
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
            Note (optional)
          </span>
          <textarea
            value={note}
            onChange={(input) => setNote(input.target.value)}
            rows={2}
            placeholder="Accessibility needs, group name…"
            className="field-input resize-none"
          />
        </label>
      )}

      <TicketStepper value={tickets} max={max} onChange={setTickets} />

      <BookingActions
        tickets={safeTickets}
        unitPrice={event.ticketPrice}
        hint={hint}
        disabled={missingPass || missingAttendee}
        submitting={submitting}
        onConfirm={confirm}
      />
    </div>
  )
}
