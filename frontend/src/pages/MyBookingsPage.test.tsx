import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MyBookingsPage from './MyBookingsPage'
import { AuthProvider } from '../context/AuthContext'
import { ToastProvider } from '../context/ToastContext'
import { cancelBooking, listMyBookings } from '../api/client'
import type { Booking } from '../api/types'

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>()
  return {
    ...actual,
    listMyBookings: vi.fn(),
    cancelBooking: vi.fn(),
  }
})

const listMock = vi.mocked(listMyBookings)
const cancelMock = vi.mocked(cancelBooking)

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'booking-1',
    tickets: 2,
    totalPrice: 100,
    bookedAt: '2030-01-01T12:00:00Z',
    status: 'confirmed',
    cancelledAt: null,
    metadata: null,
    event: {
      id: 'event-1',
      code: 'EVT-001',
      name: 'Rock Night',
      venue: 'Grand Arena',
      category: 'concert',
      dateTime: '2999-01-05T19:00:00Z',
      ticketPrice: 50,
      seatsAvailable: 10,
    },
    ...overrides,
  }
}

function renderPage() {
  localStorage.setItem('ticket_booking_token', 'test-token')
  localStorage.setItem(
    'ticket_booking_user',
    JSON.stringify({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      role: 'user',
      createdAt: '2030-01-01T00:00:00Z',
    }),
  )
  return render(
    <MemoryRouter>
      <AuthProvider>
        <ToastProvider>
          <MyBookingsPage />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('MyBookingsPage cancel visibility', () => {
  beforeEach(() => {
    listMock.mockReset()
    cancelMock.mockReset()
  })

  it('shows Cancel only for confirmed bookings of events that have not started', async () => {
    listMock.mockResolvedValue([
      booking({ id: 'future' }),
      booking({
        id: 'started',
        status: 'confirmed',
        event: {
          ...booking().event,
          id: 'event-2',
          name: 'Jazz Evening',
          dateTime: '2000-01-01T00:00:00Z',
        },
      }),
      booking({
        id: 'cancelled',
        status: 'cancelled',
        cancelledAt: '2030-01-02T00:00:00Z',
        event: { ...booking().event, id: 'event-3', name: 'Theatre Night' },
      }),
    ])

    renderPage()

    expect(await screen.findByText('Rock Night')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1)
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
    expect(screen.getByText('Confirmed · event started')).toBeInTheDocument()
  })

  it('filters bookings by event name, venue or ID via search', async () => {
    const user = userEvent.setup()
    listMock.mockResolvedValue([
      booking({ id: 'booking-a' }),
      booking({
        id: 'booking-b',
        event: {
          ...booking().event,
          id: 'event-2',
          name: 'Jazz Evening',
          venue: 'Blue Note Hall',
        },
      }),
    ])

    renderPage()
    expect(await screen.findByText('Rock Night')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Search bookings'), 'jazz')
    expect(screen.queryByText('Rock Night')).not.toBeInTheDocument()
    expect(screen.getByText('Jazz Evening')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Search bookings'))
    await user.type(screen.getByLabelText('Search bookings'), 'booking-a')
    expect(screen.getByText('Rock Night')).toBeInTheDocument()
    expect(screen.queryByText('Jazz Evening')).not.toBeInTheDocument()
  })

  it('cancels after confirmation and updates the card', async () => {
    const user = userEvent.setup()
    const current = booking()
    listMock.mockResolvedValue([current])
    cancelMock.mockResolvedValue({
      ...current,
      status: 'cancelled',
      cancelledAt: '2030-01-03T00:00:00Z',
    })

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

    const dialog = screen.getByRole('dialog', { name: 'Cancel this booking?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel booking' }))

    expect(cancelMock).toHaveBeenCalledWith('test-token', 'booking-1')
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('renders the metadata badges for every booking template', async () => {
    listMock.mockResolvedValue([
      booking({
        id: 'seats',
        metadata: {
          template: 'theatre',
          seats: ['D5', 'D6'],
        },
        event: {
          ...booking().event,
          id: 'event-seats',
          name: 'Theatre Night',
          category: 'theatre',
        },
      }),
      booking({
        id: 'zone',
        metadata: { template: 'concert', zone: 'fan_pit', standingOnly: true },
        event: {
          ...booking().event,
          id: 'event-zone',
          name: 'Stadium Rock',
          category: 'concert',
        },
      }),
      booking({
        id: 'stand',
        metadata: { template: 'sports', stand: 'north', tier: 'upper' },
        event: {
          ...booking().event,
          id: 'event-stand',
          name: 'City Derby',
          category: 'sports',
        },
      }),
      booking({
        id: 'slot',
        metadata: { template: 'festival', timeSlot: 'evening' },
        event: {
          ...booking().event,
          id: 'event-slot',
          name: 'Harbour Festival',
          category: 'festival',
        },
      }),
      booking({
        id: 'pass',
        metadata: {
          template: 'conference',
          passType: 'student',
          attendeeName: 'Ada Lovelace',
        },
        event: {
          ...booking().event,
          id: 'event-pass',
          name: 'FutureStack',
          category: 'conference',
        },
      }),
      booking({
        id: 'general-admission',
        metadata: { template: 'comedy' },
        event: {
          ...booking().event,
          id: 'event-ga',
          name: 'Comedy Night',
          category: 'comedy',
        },
      }),
    ])

    renderPage()

    expect(await screen.findByText('D5')).toBeInTheDocument()
    expect(screen.getByText('D6')).toBeInTheDocument()
    expect(screen.getByText('Fan Pit')).toBeInTheDocument()
    expect(screen.getByText('North Stand · Upper Tier')).toBeInTheDocument()
    expect(screen.getByText('Evening (4 PM–8 PM)')).toBeInTheDocument()
    expect(screen.getByText('Student Pass · Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('General admission')).toBeInTheDocument()
  })
})
