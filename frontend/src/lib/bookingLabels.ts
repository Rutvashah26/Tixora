import type { BookingMetadata } from '../api/types'

const ZONE_LABELS: Record<string, string> = {
  fan_pit: 'Fan Pit',
  ga_floor: 'GA Floor',
  vip_lounge: 'VIP Lounge',
  seated_balcony: 'Seated Balcony',
}

const STAND_LABELS: Record<string, string> = {
  north: 'North Stand',
  south: 'South Stand',
  east: 'East Pavilion',
  west: 'West Club',
}

const TIER_LABELS: Record<string, string> = {
  lower: 'Lower Bowl',
  upper: 'Upper Tier',
}

const SLOT_LABELS: Record<string, string> = {
  morning: 'Morning (10 AM–1 PM)',
  afternoon: 'Afternoon (1 PM–4 PM)',
  evening: 'Evening (4 PM–8 PM)',
  'all-day': 'All-Day Pass',
}

const PASS_LABELS: Record<string, string> = {
  general: 'General Delegate',
  keynote: 'Keynote + Workshops',
  student: 'Student Pass',
}

export function zoneLabel(id: string): string {
  return ZONE_LABELS[id] ?? id
}

export function standLabel(id: string): string {
  return STAND_LABELS[id] ?? id
}

export function tierLabel(id: string): string {
  return TIER_LABELS[id] ?? id
}

export function timeSlotLabel(id: string): string {
  return SLOT_LABELS[id] ?? id
}

export function passTypeLabel(id: string): string {
  return PASS_LABELS[id] ?? id
}

export interface MetadataSummary {
  seats: string[]
  zone?: string
  stand?: string
  timeSlot?: string
  pass?: string
  attendee?: string
  organization?: string
  note?: string
  show?: string
  generalAdmission: boolean
}

function movieShowLabel(metadata: BookingMetadata): string | undefined {
  if (!metadata.showTime) return undefined
  const bits: string[] = []
  if (metadata.showDate) {
    const parsed = new Date(`${metadata.showDate}T00:00:00`)
    if (!Number.isNaN(parsed.getTime())) {
      bits.push(
        parsed.toLocaleDateString(undefined, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
      )
    }
  }
  bits.push(metadata.showTime)
  if (metadata.format) bits.push(metadata.format)
  return bits.join(' · ')
}

/** Start of the booked show (cinema) or null for other bookings. */
export function bookingShowStart(metadata: BookingMetadata | null): Date | null {
  if (!metadata) return null
  if (metadata.showStart) {
    const parsed = new Date(metadata.showStart)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  if (!metadata.showId) return null
  const parsed = new Date(`${metadata.showId}:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** Normalise stored metadata into display-friendly values. */
export function summariseMetadata(metadata: BookingMetadata | null): MetadataSummary {
  if (!metadata) {
    return { seats: [], generalAdmission: false }
  }

  const seats = metadata.seats ?? []
  const zone = metadata.zone ? zoneLabel(metadata.zone) : undefined
  const stand =
    metadata.stand && metadata.tier
      ? `${standLabel(metadata.stand)} · ${tierLabel(metadata.tier)}`
      : metadata.stand
        ? standLabel(metadata.stand)
        : undefined
  const timeSlot = metadata.timeSlot ? timeSlotLabel(metadata.timeSlot) : undefined
  const pass = metadata.passType ? passTypeLabel(metadata.passType) : undefined
  const show = movieShowLabel(metadata)

  return {
    seats,
    zone,
    stand,
    timeSlot,
    pass,
    attendee: metadata.attendeeName,
    organization: metadata.organization,
    note: metadata.note,
    show,
    generalAdmission:
      seats.length === 0 &&
      !zone &&
      !stand &&
      !timeSlot &&
      !pass &&
      !show &&
      !metadata.note,
  }
}
