export interface User {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
  createdAt: string
}

export type Category =
  | 'comedy'
  | 'concert'
  | 'conference'
  | 'exhibition'
  | 'festival'
  | 'sports'
  | 'theatre'

export interface BookingMetadata {
  template: Category
  seats?: string[]
  zone?: string
  stand?: string
  tier?: string
  timeSlot?: string
  passType?: string
  attendeeName?: string
  organization?: string
  note?: string
  standingOnly?: boolean
  showId?: string
  showDate?: string
  showTime?: string
  showStart?: string
  format?: string
  screen?: string
  [key: string]: unknown
}

export interface ZoneAvailability {
  id: string
  label: string
  capacity: number
  remaining: number
  tags: string[]
}

export interface TierAvailability {
  id: string
  label: string
  capacity: number
  remaining: number
}

export interface StandAvailability {
  id: string
  label: string
  tiers: TierAvailability[]
}

export interface TimeSlotAvailability {
  id: string
  label: string
  capacity: number
  remaining: number
  started: boolean
}

export interface PassTypeAvailability {
  id: string
  label: string
}

export interface MovieShow {
  id: string
  date: string
  day: string
  dayNumber: number
  month: string
  time: string
  format: string
  price: number
  capacity: number
  remaining: number
  soldSeats: string[]
  started: boolean
  fastFilling: boolean
}

export interface EventAvailability {
  template: Category
  seatsAvailable: number
  soldSeats: string[]
  zones: ZoneAvailability[]
  stands: StandAvailability[]
  timeSlots: TimeSlotAvailability[]
  passTypes: PassTypeAvailability[]
  shows?: MovieShow[]
}

export interface EventItem {
  id: string
  code: string
  name: string
  venue: string
  category: Category
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
  createdAt: string
  updatedAt: string
}

export interface EventSummary {
  id: string
  code: string
  name: string
  venue: string
  category: Category
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
}

export interface Booking {
  id: string
  tickets: number
  totalPrice: number
  bookedAt: string
  status: 'confirmed' | 'cancelled'
  cancelledAt: string | null
  metadata: BookingMetadata | null
  event: EventSummary
}

export interface AuthResponse {
  token: string
  user: User
}

export interface EventInput {
  code: string
  name: string
  venue: string
  category: Category
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
}

export interface EventFilters {
  q?: string
  category?: string
  from?: string
  to?: string
  minPrice?: string
  maxPrice?: string
}
