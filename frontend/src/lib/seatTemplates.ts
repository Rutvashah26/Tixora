import type { Category } from '../api/types'

export type BookingTemplateKind = 'seatmap' | 'zone' | 'timeslot' | 'standard'

export interface SeatRow {
  id: string
  label: string
  /** Logical column groups, e.g. [3, 6, 3] for an aisle-separated row. */
  widths: number[]
  seats: string[]
  bestSeats: string[]
}

export interface SeatSection {
  id: string
  label: string
  rows: SeatRow[]
}

export interface SeatTemplate {
  category: Category
  title: string
  description: string
  maxTickets: number
  stageLabel: string
  sections: SeatSection[]
  crowdWorkZone?: boolean
}

function row(
  id: string,
  label: string,
  seats: string[],
  widths: number[],
  bestCount = 0,
): SeatRow {
  const start = Math.max(0, Math.floor((seats.length - bestCount) / 2))
  return {
    id,
    label,
    widths,
    seats,
    bestSeats: bestCount > 0 ? seats.slice(start, start + bestCount) : [],
  }
}

function numberedSeats(prefix: string, count: number, separator = ''): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}${separator}${index + 1}`)
}

function theatreRow(letter: string, count: number, widths: number[], best: number): SeatRow {
  return row(`row-${letter.toLowerCase()}`, letter, numberedSeats(letter, count), widths, best)
}

function clubRow(
  id: string,
  label: string,
  prefix: string,
  from: number,
  to: number,
): SeatRow {
  const seats = numberedSeats(prefix, to, '-').slice(from - 1)
  return row(id, label, seats, [seats.length])
}

const THEATRE_TEMPLATE: SeatTemplate = {
  category: 'theatre',
  title: 'Theatre seating',
  description: 'Pick a seat across three tiered sections.',
  maxTickets: 10,
  stageLabel: 'STAGE / SCREEN',
  sections: [
    {
      id: 'orchestra',
      label: 'Orchestra',
      rows: [
        theatreRow('A', 12, [3, 6, 3], 4),
        theatreRow('B', 12, [3, 6, 3], 4),
        theatreRow('C', 12, [3, 6, 3], 4),
      ],
    },
    {
      id: 'grand-circle',
      label: 'Grand Circle',
      rows: [
        theatreRow('D', 14, [4, 6, 4], 6),
        theatreRow('E', 14, [4, 6, 4], 6),
        theatreRow('F', 14, [4, 6, 4], 6),
      ],
    },
    {
      id: 'royal-balcony',
      label: 'Royal Balcony',
      rows: [
        theatreRow('G', 10, [2, 2, 2, 2, 2], 2),
        theatreRow('H', 10, [2, 2, 2, 2, 2], 2),
      ],
    },
  ],
}

const COMEDY_TEMPLATE: SeatTemplate = {
  category: 'comedy',
  title: 'Comedy club',
  description: 'Front-row tables sit in the crowd-work zone.',
  maxTickets: 6,
  stageLabel: 'STAGE',
  crowdWorkZone: true,
  sections: [
    {
      id: 'front-row',
      label: 'Front-Row Tables',
      rows: [
        clubRow('front-a', 'Front A', 'FRONT', 1, 8),
        clubRow('front-b', 'Front B', 'FRONT', 9, 16),
      ],
    },
    {
      id: 'standard-rows',
      label: 'Standard Rows',
      rows: [
        row('standard-a', 'Row A', numberedSeats('STD-', 14), [3, 8, 3]),
        row('standard-b', 'Row B', numberedSeats('STD-', 28).slice(14), [3, 8, 3]),
        row('standard-c', 'Row C', numberedSeats('STD-', 42).slice(28), [3, 8, 3]),
        row('standard-d', 'Row D', numberedSeats('STD-', 56).slice(42), [3, 8, 3]),
        row('standard-e', 'Row E', numberedSeats('STD-', 70).slice(56), [3, 8, 3]),
      ],
    },
  ],
}

/** Category-specific seating layouts. Theatre and comedy use seat maps. */
export const SEAT_TEMPLATES: Partial<Record<Category, SeatTemplate>> = {
  theatre: THEATRE_TEMPLATE,
  comedy: COMEDY_TEMPLATE,
}

const TEMPLATE_KINDS: Record<Category, BookingTemplateKind> = {
  theatre: 'seatmap',
  comedy: 'seatmap',
  sports: 'zone',
  concert: 'zone',
  festival: 'timeslot',
  exhibition: 'timeslot',
  conference: 'standard',
}

export function bookingTemplateKind(category: Category): BookingTemplateKind {
  return TEMPLATE_KINDS[category] ?? 'standard'
}

export function seatTemplateFor(category: Category): SeatTemplate {
  return SEAT_TEMPLATES[category] ?? THEATRE_TEMPLATE
}

export function seatRows(template: SeatTemplate): SeatRow[] {
  return template.sections.flatMap((section) => section.rows)
}

/** Compact label shown inside a seat button (the full label stays accessible). */
export function seatShortLabel(seat: string): string {
  const dash = seat.lastIndexOf('-')
  return dash === -1 ? seat : seat.slice(dash + 1)
}
