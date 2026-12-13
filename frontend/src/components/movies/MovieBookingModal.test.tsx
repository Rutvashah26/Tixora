import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import MovieBookingModal from './MovieBookingModal'
import type { EventAvailability, EventItem, MovieShow } from '../../api/types'

function movieEvent(): EventItem {
  return {
    id: 'movie-1',
    code: 'EVT-MOVIE-014',
    name: 'The Last Horizon',
    venue: 'Tixora Cineplex',
    category: 'theatre',
    dateTime: '2030-01-05T10:30:00Z',
    ticketPrice: 18,
    seatsAvailable: 150,
    createdAt: '2030-01-01T00:00:00Z',
    updatedAt: '2030-01-01T00:00:00Z',
  }
}

function show(overrides: Partial<MovieShow> = {}): MovieShow {
  return {
    id: '2030-01-05T20:30',
    date: '2030-01-05',
    day: 'Sat',
    dayNumber: 5,
    month: 'Jan',
    time: '8:30 PM',
    format: 'LUXE',
    price: 23,
    capacity: 60,
    remaining: 44,
    soldSeats: ['B4'],
    started: false,
    fastFilling: false,
    ...overrides,
  }
}

function availability(shows: MovieShow[]): EventAvailability {
  return {
    template: 'theatre',
    seatsAvailable: 150,
    soldSeats: ['B4'],
    zones: [],
    stands: [],
    timeSlots: [],
    passTypes: [],
    shows,
  }
}

function setup(shows = [
  show(),
  show({
    id: '2030-01-06T15:15',
    date: '2030-01-06',
    day: 'Sun',
    dayNumber: 6,
    time: '3:15 PM',
    format: 'Dolby Atmos',
    price: 20.5,
  }),
]) {
  const onConfirm = vi.fn()
  render(
    <MovieBookingModal
      event={movieEvent()}
      availability={availability(shows)}
      submitting={false}
      onConfirm={onConfirm}
    />,
  )
  return { onConfirm, user: userEvent.setup() }
}

describe('MovieBookingModal', () => {
  it('opens on the movie details before revealing showtimes or prices', () => {
    setup()

    expect(
      screen.getByRole('heading', { name: 'The Last Horizon' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Showtimes every day/)).toBeInTheDocument()
    expect(screen.queryByText('8:30 PM')).not.toBeInTheDocument()
    expect(screen.queryByText('₹23.00')).not.toBeInTheDocument()
  })

  it('lists the week strip and per-show prices once showtimes are opened', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: /Select showtime/ }))

    expect(screen.getByRole('button', { name: /Sat/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sun/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /8:30 PM/ })).toHaveTextContent('₹23.00')

    await user.click(screen.getByRole('button', { name: /Sun/ }))

    expect(screen.getByRole('button', { name: /3:15 PM/ })).toHaveTextContent('₹20.50')
  })

  it('confirms a seat with the chosen showtime metadata', async () => {
    const { onConfirm, user } = setup()

    await user.click(screen.getByRole('button', { name: /Select showtime/ }))
    await user.click(screen.getByRole('button', { name: /8:30 PM/ }))
    await user.click(screen.getByRole('button', { name: /Select seats/ }))
    await user.click(screen.getByRole('button', { name: 'Seat B5' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(1, {
      template: 'theatre',
      showId: '2030-01-05T20:30',
      seats: ['B5'],
    })
  })

  it('disables sold-out and started shows', async () => {
    setup([
      show({ id: '2030-01-05T10:30', time: '10:30 AM', started: true }),
      show({ id: '2030-01-05T15:15', time: '3:15 PM', remaining: 0 }),
    ])
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: /Select showtime/ }))

    expect(screen.getByRole('button', { name: /10:30 AM/ })).toBeDisabled()
    const soldOut = screen.getByRole('button', { name: /3:15 PM/ })
    expect(soldOut).toBeDisabled()
    expect(within(soldOut).getByText('Sold out')).toBeInTheDocument()
  })
})
