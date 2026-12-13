import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BookingModal from './BookingModal'
import { fetchAvailability, ApiError } from '../api/client'
import type { EventAvailability, EventItem } from '../api/types'

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>()
  return {
    ...actual,
    fetchAvailability: vi.fn(),
  }
})

const fetchMock = vi.mocked(fetchAvailability)

const event: EventItem = {
  id: 'event-1',
  code: 'EVT-001',
  name: 'Rock Night',
  venue: 'Grand Arena',
  category: 'comedy',
  dateTime: '2030-01-05T19:00:00Z',
  ticketPrice: 50,
  seatsAvailable: 20,
  createdAt: '2030-01-01T00:00:00Z',
  updatedAt: '2030-01-01T00:00:00Z',
}

function availability(overrides: Partial<EventAvailability> = {}): EventAvailability {
  return {
    template: 'comedy',
    seatsAvailable: 20,
    soldSeats: ['STD-1'],
    zones: [],
    stands: [],
    timeSlots: [],
    passTypes: [],
    ...overrides,
  }
}

function setup(overrides: Partial<EventItem> = {}, data = availability()) {
  fetchMock.mockResolvedValue(data)
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  const view = render(
    <BookingModal
      event={{ ...event, ...overrides }}
      token="test-token"
      submitting={false}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  )
  return { onConfirm, onClose, view, user: userEvent.setup() }
}

beforeEach(() => {
  fetchMock.mockReset()
})

describe('BookingModal', () => {
  it('loads live availability for the event before booking', async () => {
    setup()

    expect(await screen.findByRole('heading', { name: 'Comedy club' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('test-token', 'event-1')
    expect(screen.getByRole('button', { name: 'Seat STD-1' })).toBeDisabled()
  })

  it('shows a retryable error when availability cannot load', async () => {
    fetchMock.mockRejectedValue(new ApiError(500, 'ERROR', 'Seat map unavailable'))

    render(
      <BookingModal
        event={event}
        token="test-token"
        submitting={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )

    expect(await screen.findByText('Seat map unavailable')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('delegates to the seat map template and returns metadata', async () => {
    const { onConfirm, user } = setup()

    await screen.findByRole('heading', { name: 'Comedy club' })
    await user.click(screen.getByRole('button', { name: 'Seat STD-2' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(1, {
      template: 'comedy',
      seats: ['STD-2'],
    })
  })

  it('uses the zone template for concerts', async () => {
    setup(
      { category: 'concert' },
      availability({
        template: 'concert',
        zones: [
          {
            id: 'ga_floor',
            label: 'GA Floor',
            capacity: 100,
            remaining: 100,
            tags: ['Standing Only'],
          },
        ],
      }),
    )

    expect(await screen.findByRole('heading', { name: 'Concert zones' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'GA Floor' })).toBeInTheDocument()
  })

  it('resets the selection when the event changes', async () => {
    const { view, user } = setup()

    await screen.findByRole('heading', { name: 'Comedy club' })
    await user.click(screen.getByRole('button', { name: 'Seat STD-2' }))
    expect(screen.getByText(/Selected seats: STD-2/)).toBeInTheDocument()

    view.rerender(
      <BookingModal
        event={{ ...event, id: 'event-2', name: 'Jazz Night' }}
        token="test-token"
        submitting={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Comedy club' })).toBeInTheDocument()
    expect(screen.queryByText(/Selected seats:/)).not.toBeInTheDocument()
  })
})
