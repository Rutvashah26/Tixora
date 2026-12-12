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

  it('shows selected seats and general admission metadata', async () => {
    listMock.mockResolvedValue([
      booking({
        id: 'with-seats',
        metadata: {
          template: 'concert',
          seats: ['FLOOR-1', 'FLOOR-2'],
        },
      }),
      booking({
        id: 'general-admission',
        metadata: { template: 'theatre' },
        event: {
          ...booking().event,
          id: 'event-2',
          name: 'Theatre Night',
          category: 'theatre',
        },
      }),
    ])

    renderPage()

    expect(await screen.findByText('FLOOR-1')).toBeInTheDocument()
    expect(screen.getByText('FLOOR-2')).toBeInTheDocument()
    expect(screen.getByText('General admission')).toBeInTheDocument()
  })
})
