import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import EventCard from './EventCard'
import type { EventItem } from '../api/types'

const baseEvent: EventItem = {
  id: 'event-1',
  code: 'EVT-001',
  name: 'Rock Night',
  venue: 'Grand Arena',
  category: 'concert',
  dateTime: '2999-01-05T19:00:00Z',
  ticketPrice: 50,
  seatsAvailable: 10,
  createdAt: '2030-01-01T00:00:00Z',
  updatedAt: '2030-01-01T00:00:00Z',
}

function renderCard(overrides: Partial<EventItem> = {}) {
  render(<EventCard event={{ ...baseEvent, ...overrides }} onBook={vi.fn()} />)
}

describe('EventCard book button states', () => {
  it('is enabled for a future event with seats', () => {
    renderCard()

    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeEnabled()
  })

  it('is disabled and labelled when sold out', () => {
    renderCard({ seatsAvailable: 0 })

    const button = screen.getByRole('button', { name: 'Sold out' })
    expect(button).toBeDisabled()
    expect(screen.getByText('No seats left')).toBeInTheDocument()
  })

  it('is disabled and labelled when the event has started', () => {
    renderCard({ dateTime: '2000-01-01T00:00:00Z' })

    expect(screen.getByRole('button', { name: 'Event ended' })).toBeDisabled()
  })

  it('draws attention to low seat counts', () => {
    renderCard({ seatsAvailable: 18 })

    expect(screen.getByText('Only 18 seats left')).toHaveClass('text-amber-700')
  })

  it('keeps normal seat counts quiet', () => {
    renderCard({ seatsAvailable: 80 })

    expect(screen.getByText('80 seats left')).toHaveClass('text-slate-500')
  })

  it('badges the newer categories', () => {
    renderCard({ category: 'comedy' })

    expect(screen.getByText('Comedy')).toHaveClass('text-rose-700')
  })
})
