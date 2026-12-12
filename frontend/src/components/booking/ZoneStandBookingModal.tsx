import { useState } from 'react'
import BookingActions from './BookingActions'
import TicketStepper from './TicketStepper'
import type {
  BookingMetadata,
  EventAvailability,
  EventItem,
  StandAvailability,
  ZoneAvailability,
} from '../../api/types'

interface ZoneStandBookingModalProps {
  event: EventItem
  availability: EventAvailability
  submitting: boolean
  onConfirm: (tickets: number, metadata: BookingMetadata) => void
}

const STAND_POSITIONS: Record<string, string> = {
  north: 'left-1/2 top-2 -translate-x-1/2',
  south: 'bottom-2 left-1/2 -translate-x-1/2',
  east: 'right-2 top-1/2 -translate-y-1/2',
  west: 'left-2 top-1/2 -translate-y-1/2',
}

function standStatus(stand: StandAvailability): 'sold' | 'fast' | 'open' {
  const remaining = stand.tiers.reduce((sum, tier) => sum + tier.remaining, 0)
  if (remaining <= 0) return 'sold'
  if (Math.max(...stand.tiers.map((tier) => tier.remaining)) <= 5) return 'fast'
  return 'open'
}

function statusTone(status: 'sold' | 'fast' | 'open'): string {
  if (status === 'sold') {
    return 'border-slate-800 bg-slate-800/70 text-slate-600'
  }
  if (status === 'fast') {
    return 'border-amber-400/50 bg-amber-500/10 text-amber-200'
  }
  return 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
}

export default function ZoneStandBookingModal({
  event,
  availability,
  submitting,
  onConfirm,
}: ZoneStandBookingModalProps) {
  return event.category === 'sports' ? (
    <SportsBooking
      event={event}
      availability={availability}
      submitting={submitting}
      onConfirm={onConfirm}
    />
  ) : (
    <ConcertBooking
      event={event}
      availability={availability}
      submitting={submitting}
      onConfirm={onConfirm}
    />
  )
}

function SportsBooking({
  event,
  availability,
  submitting,
  onConfirm,
}: ZoneStandBookingModalProps) {
  const [standId, setStandId] = useState<string | null>(null)
  const [tierId, setTierId] = useState<string | null>(null)
  const [tickets, setTickets] = useState(1)

  const stand = availability.stands.find((item) => item.id === standId)
  const tier = stand?.tiers.find((item) => item.id === tierId)
  const max = Math.max(
    1,
    Math.min(
      8,
      event.seatsAvailable,
      availability.seatsAvailable,
      tier?.remaining ?? 8,
    ),
  )
  const safeTickets = Math.min(tickets, max)

  const pickStand = (next: StandAvailability) => {
    if (standStatus(next) === 'sold') return
    setStandId(next.id)
    setTierId(null)
    setTickets(1)
  }

  const pickTier = (remaining: number) => {
    setTickets((current) => Math.min(current, Math.max(1, remaining)))
  }

  const hint = !stand
    ? 'Choose a stand to continue'
    : !tier
      ? 'Choose a tier to continue'
      : null

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-white">Stadium stands</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Pick a stand, then choose a tier. Seats are assigned together in that block.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative aspect-[4/3] rounded-2xl border border-white/10 bg-slate-950/60 p-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 150"
            className="absolute inset-8 h-[calc(100%-4rem)] w-[calc(100%-4rem)] text-emerald-400/20"
          >
            <rect x="4" y="4" width="192" height="142" rx="10" fill="none" stroke="currentColor" />
            <line x1="100" y1="4" x2="100" y2="146" stroke="currentColor" />
            <circle cx="100" cy="75" r="22" fill="none" stroke="currentColor" />
            <rect x="55" y="45" width="90" height="60" fill="none" stroke="currentColor" />
          </svg>
          {availability.stands.map((item) => {
            const status = standStatus(item)
            const active = item.id === standId
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={active}
                disabled={status === 'sold'}
                onClick={() => pickStand(item)}
                className={`absolute ${STAND_POSITIONS[item.id] ?? 'left-1/2 top-1/2'} w-28 rounded-full border px-2 py-1.5 text-[10px] font-semibold transition ${statusTone(status)} ${
                  active ? 'ring-2 ring-cyan-300 ring-offset-2 ring-offset-slate-950' : ''
                } disabled:cursor-not-allowed`}
              >
                {item.label}
              </button>
            )
          })}
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Pitch
          </span>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {stand ? stand.label : 'Select a stand'}
            </p>
            {stand ? (
              <div className="mt-2 space-y-2">
                {stand.tiers.map((option) => {
                  const active = option.id === tierId
                  const full = option.remaining <= 0
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-label={option.label}
                      aria-pressed={active}
                      disabled={full}
                      onClick={() => {
                        setTierId(option.id)
                        pickTier(option.remaining)
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? 'border-cyan-300 bg-cyan-400/10 text-cyan-200'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/40'
                      } disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      <span>{option.label}</span>
                      <span className="tabular-nums text-slate-500">
                        {option.remaining} left
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                North, South, East and West stands surround the pitch.
              </p>
            )}
          </div>

          <TicketStepper value={tickets} max={max} onChange={setTickets} />
          <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-400">
            Best available adjacent seats in this block will be auto-assigned.
          </p>
        </div>
      </div>

      <BookingActions
        tickets={safeTickets}
        unitPrice={event.ticketPrice}
        hint={hint}
        disabled={!stand || !tier}
        submitting={submitting}
        onConfirm={() =>
          onConfirm(safeTickets, {
            template: 'sports',
            stand: stand!.id,
            tier: tier!.id,
          })
        }
      />
    </div>
  )
}

function ConcertBooking({
  event,
  availability,
  submitting,
  onConfirm,
}: ZoneStandBookingModalProps) {
  const [zoneId, setZoneId] = useState<string | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const [tickets, setTickets] = useState(1)

  const zone = availability.zones.find((item) => item.id === zoneId)
  const max = Math.max(
    1,
    Math.min(
      event.seatsAvailable,
      availability.seatsAvailable,
      zone?.remaining ?? availability.seatsAvailable,
    ),
  )
  const safeTickets = Math.min(tickets, max)
  const requiresAck = zone?.id === 'fan_pit'
  const hint = !zone
    ? 'Choose a zone to continue'
    : requiresAck && !acknowledged
      ? 'Acknowledge the standing-only zone to continue'
      : null

  const pickZone = (next: ZoneAvailability) => {
    if (next.remaining <= 0) return
    setZoneId(next.id)
    setAcknowledged(false)
    setTickets((current) =>
      Math.min(current, Math.max(1, next.remaining)),
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-white">Concert zones</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          One zone per booking. Availability updates live as seats sell.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
          <div className="rounded-t-2xl border-t-2 border-cyan-300/60 bg-gradient-to-b from-cyan-400/20 to-transparent py-2 text-center text-[11px] font-semibold uppercase tracking-[0.3em] text-cyan-200">
            MAIN STAGE
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {availability.zones.map((item) => {
              const active = item.id === zoneId
              const sold = item.remaining <= 0
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Zone ${item.label}`}
                  aria-pressed={active}
                  disabled={sold}
                  onClick={() => pickZone(item)}
                  className={`rounded-xl border px-2 py-3 text-xs font-semibold transition ${
                    active
                      ? 'border-cyan-300 bg-cyan-400/15 text-cyan-200'
                      : sold
                        ? 'border-slate-800 bg-slate-800/50 text-slate-600'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/40'
                  } disabled:cursor-not-allowed`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          {availability.zones.map((item) => {
            const active = item.id === zoneId
            const sold = item.remaining <= 0
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={active}
                disabled={sold}
                onClick={() => pickZone(item)}
                className={`block w-full rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-cyan-300 bg-cyan-400/10'
                    : 'border-white/10 bg-white/5 hover:border-cyan-400/40'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{item.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      sold
                        ? 'bg-slate-700 text-slate-300'
                        : item.remaining <= 5
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {sold ? 'Sold out' : `${item.remaining} left`}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            )
          })}

          {requiresAck && (
            <label className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(change) => setAcknowledged(change.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-slate-900 accent-amber-400"
              />
              I acknowledge this is a standing-only zone
            </label>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <TicketStepper value={tickets} max={max} onChange={setTickets} />
        <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-400">
          {zone ? `${zone.label} · ${zone.remaining} left` : 'Select a zone to see live capacity.'}
        </p>
      </div>

      <BookingActions
        tickets={safeTickets}
        unitPrice={event.ticketPrice}
        hint={hint}
        disabled={!zone || (requiresAck && !acknowledged)}
        submitting={submitting}
        onConfirm={() =>
          onConfirm(safeTickets, {
            template: 'concert',
            zone: zone!.id,
            ...(requiresAck ? { standingOnly: true } : {}),
          })
        }
      />
    </div>
  )
}
