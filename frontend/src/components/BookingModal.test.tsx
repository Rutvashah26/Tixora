import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import BookingModal from './BookingModal'
import type { EventItem } from '../api/types'

const event: EventItem = {
  id: 'event-1',
  code: 'EVT-001',
  name: 'Rock Night',
  venue: 'Grand Arena',
  category: 'concert',
  dateTime: '2030-01-05T19:00:00Z',
  ticketPrice: 50,
  seatsAvailable: 3,
  createdAt: '2030-01-01T00:00:00Z',
  updatedAt: '2030-01-01T00:00:00Z',
}

function setup(overrides: Partial<EventItem> = {}) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <BookingModal
      event={{ ...event, ...overrides }}
      submitting={false}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  )
  return { onConfirm, onClose, user: userEvent.setup() }
}

describe('BookingModal', () => {
  it('starts at one ticket and shows the live total', () => {
    setup()

    expect(screen.getByLabelText('Number of tickets')).toHaveValue(1)
    expect(screen.getByRole('button', { name: /Confirm · \$50\.00/ })).toBeInTheDocument()
  })

  it('updates the total as tickets are added', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))

    expect(screen.getByLabelText('Number of tickets')).toHaveValue(2)
    expect(screen.getByRole('button', { name: /Confirm · \$100\.00/ })).toBeInTheDocument()
  })

  it('never exceeds the seats available', async () => {
    const { user } = setup({ seatsAvailable: 2 })

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))

    expect(screen.getByLabelText('Number of tickets')).toHaveValue(2)
    expect(screen.getByRole('button', { name: 'Add one ticket' })).toBeDisabled()
  })

  it('never goes below one ticket', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Remove one ticket' }))

    expect(screen.getByLabelText('Number of tickets')).toHaveValue(1)
    expect(screen.getByRole('button', { name: 'Remove one ticket' })).toBeDisabled()
  })

  it('passes the chosen ticket count to the confirm handler', async () => {
    const { user, onConfirm } = setup()

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: /Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(2)
  })
})
