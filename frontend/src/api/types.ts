export interface User {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
  createdAt: string
}

export type Category = 'concert' | 'conference' | 'sports' | 'theatre'

export interface BookingMetadata {
  template: Category
  seats?: string[]
  [key: string]: unknown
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
