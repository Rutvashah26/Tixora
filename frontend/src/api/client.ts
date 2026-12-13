import axios, { isAxiosError } from 'axios'
import type {
  AuthResponse,
  Booking,
  BookingMetadata,
  EventAvailability,
  EventFilters,
  EventInput,
  EventItem,
  User,
} from './types'

const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://127.0.0.1:8000/api'

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    Accept: 'application/json',
  },
})

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  token?: string | null
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`

  try {
    const response = await apiClient.request<unknown>({
      url: path,
      method: options.method ?? 'GET',
      data: options.body,
      headers,
    })
    if (response.status === 204) return undefined as T
    return response.data as T
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      const payload = error.response.data as
        | { error?: { code?: string; message?: string } }
        | null
        | undefined
      throw new ApiError(
        error.response.status,
        payload?.error?.code ?? 'ERROR',
        payload?.error?.message ?? `Request failed with status ${error.response.status}`,
      )
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the API. Is the backend running?')
  }
}

export function registerUser(input: {
  name: string
  email: string
  password: string
}): Promise<User> {
  return request<User>('/auth/register', { method: 'POST', body: input })
}

export function loginUser(input: { email: string; password: string }): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', { method: 'POST', body: input })
}

export function listEvents(token: string): Promise<EventItem[]> {
  return request<EventItem[]>('/events', { token })
}

export function fetchAvailability(
  token: string,
  eventId: string,
): Promise<EventAvailability> {
  return request<EventAvailability>(`/events/${eventId}/availability`, { token })
}

export function searchEvents(token: string, filters: EventFilters): Promise<EventItem[]> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, value)
  }
  const query = params.toString()
  return request<EventItem[]>(`/events/search${query ? `?${query}` : ''}`, { token })
}

export function createEvent(token: string, input: EventInput): Promise<EventItem> {
  return request<EventItem>('/events', { method: 'POST', body: input, token })
}

export function updateEvent(
  token: string,
  eventId: string,
  input: Partial<EventInput>,
): Promise<EventItem> {
  return request<EventItem>(`/events/${eventId}`, { method: 'PUT', body: input, token })
}

export function deleteEvent(token: string, eventId: string): Promise<void> {
  return request<void>(`/events/${eventId}`, { method: 'DELETE', token })
}

export function addSeats(token: string, eventId: string, seats: number): Promise<EventItem> {
  return request<EventItem>(`/events/${eventId}/add-seats`, {
    method: 'POST',
    body: { seats },
    token,
  })
}

export function bookTickets(
  token: string,
  eventId: string,
  tickets: number,
  metadata?: BookingMetadata,
): Promise<Booking> {
  return request<Booking>(`/events/${eventId}/book`, {
    method: 'POST',
    body: metadata ? { tickets, metadata } : { tickets },
    token,
  })
}

export function listMyBookings(token: string): Promise<Booking[]> {
  return request<Booking[]>('/bookings/me', { token })
}

export function cancelBooking(token: string, bookingId: string): Promise<Booking> {
  return request<Booking>(`/bookings/${bookingId}/cancel`, { method: 'POST', token })
}
