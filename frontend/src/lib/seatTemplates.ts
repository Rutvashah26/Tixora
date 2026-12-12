import type { Category } from '../api/types'

export interface SeatSection {
  id: string
  label: string
  seats: string[]
}

export interface SeatTemplate {
  category: Category
  title: string
  description: string
  sections: SeatSection[]
}

function section(
  id: string,
  label: string,
  prefix: string,
  count: number,
  separator = '',
): SeatSection {
  return {
    id,
    label,
    seats: Array.from(
      { length: count },
      (_, index) => `${prefix}${separator}${index + 1}`,
    ),
  }
}

/**
 * Category-specific seating layouts. Labels must match the backend
 * booking templates so a selection is always accepted by the API.
 */
export const SEAT_TEMPLATES: Record<Category, SeatTemplate> = {
  theatre: {
    category: 'theatre',
    title: 'Theatre seating',
    description: 'Rows A–F, twelve seats each.',
    sections: ['A', 'B', 'C', 'D', 'E', 'F'].map((row) =>
      section(`row-${row.toLowerCase()}`, `Row ${row}`, row, 12),
    ),
  },
  concert: {
    category: 'concert',
    title: 'Concert zones',
    description: 'Pick a floor or balcony seat.',
    sections: [
      section('floor', 'Floor', 'FLOOR', 30, '-'),
      section('balcony', 'Balcony', 'BALCONY', 30, '-'),
    ],
  },
  sports: {
    category: 'sports',
    title: 'Stadium stands',
    description: 'Choose your stand and seat number.',
    sections: [
      section('north', 'North stand', 'NORTH', 20, '-'),
      section('south', 'South stand', 'SOUTH', 20, '-'),
      section('east', 'East stand', 'EAST', 20, '-'),
      section('west', 'West stand', 'WEST', 20, '-'),
    ],
  },
  conference: {
    category: 'conference',
    title: 'Conference tables',
    description: 'Reserve a chair at one of six tables.',
    sections: [1, 2, 3, 4, 5, 6].map((table) =>
      section(`table-${table}`, `Table ${table}`, `T${table}`, 10, '-'),
    ),
  },
}

export function seatTemplateFor(category: Category): SeatTemplate {
  return SEAT_TEMPLATES[category]
}

/** Compact label shown inside a seat button (the full label stays accessible). */
export function seatShortLabel(seat: string): string {
  const dash = seat.lastIndexOf('-')
  return dash === -1 ? seat : seat.slice(dash + 1)
}
