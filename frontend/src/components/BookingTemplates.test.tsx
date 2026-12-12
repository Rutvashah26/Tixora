import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SeatMapBookingModal from './booking/SeatMapBookingModal'
import ZoneStandBookingModal from './booking/ZoneStandBookingModal'
import TimeSlotBookingModal from './booking/TimeSlotBookingModal'
import StandardBookingModal from './booking/StandardBookingModal'
import type {
  Category,
  EventAvailability,
  EventItem,
} from '../api/types'

function event(category: Category, overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: `event-${category}`,
    code: 'EVT-001',
    name: `${category} night`,
    venue: 'Grand Arena',
    category,
    dateTime: '2030-01-05T19:00:00Z',
    ticketPrice: 50,
    seatsAvailable: 40,
    createdAt: '2030-01-01T00:00:00Z',
    updatedAt: '2030-01-01T00:00:00Z',
    ...overrides,
  }
}

function availability(
  template: Category,
  overrides: Partial<EventAvailability> = {},
): EventAvailability {
  return {
    template,
    seatsAvailable: 40,
    soldSeats: [],
    zones: [],
    stands: [],
    timeSlots: [],
    passTypes: [],
    ...overrides,
  }
}

function renderSeatMap(
  category: Category = 'theatre',
  overrides: Partial<EventAvailability> = {},
) {
  const onConfirm = vi.fn()
  render(
    <SeatMapBookingModal
      event={event(category)}
      availability={availability(category, overrides)}
      submitting={false}
      onConfirm={onConfirm}
    />,
  )
  return { onConfirm, user: userEvent.setup() }
}

describe('SeatMapBookingModal', () => {
  it('shows theatre tiers, sold seats and the stage', () => {
    renderSeatMap('theatre', { soldSeats: ['B4'] })

    expect(screen.getByRole('heading', { name: 'Theatre seating' })).toBeInTheDocument()
    expect(screen.getByText('STAGE / SCREEN')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Seat B4' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Seat B5' })).toBeEnabled()
    expect(screen.getByText('Best view')).toBeInTheDocument()
    expect(screen.getByText('Sold')).toBeInTheDocument()
  })

  it('confirms the selected theatre seats as metadata', async () => {
    const { onConfirm, user } = renderSeatMap('theatre')

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: 'Seat B5' }))
    await user.click(screen.getByRole('button', { name: 'Seat B6' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(2, {
      template: 'theatre',
      seats: ['B5', 'B6'],
    })
  })

  it('blocks confirmation until every ticket has a seat', async () => {
    const { user } = renderSeatMap('theatre')

    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: 'Seat B5' }))

    expect(screen.getByText(/Select 1 more seat/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Confirm/ })).toBeDisabled()
  })

  it('caps theatre bookings at ten seats', async () => {
    const { user } = renderSeatMap('theatre', { seatsAvailable: 40 })

    const input = screen.getByLabelText('Number of tickets')
    await user.clear(input)
    await user.type(input, '10')

    expect(screen.getByRole('button', { name: 'Add one ticket' })).toBeDisabled()
  })

  it('shows the comedy crowd-work zone and front-row tables', () => {
    renderSeatMap('comedy')

    expect(screen.getByText('Crowd Work Zone')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Seat FRONT-1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Seat STD-1' })).toBeInTheDocument()
  })

  it('requires an even ticket count for comedy front-row tables', async () => {
    const { user, onConfirm } = renderSeatMap('comedy')

    const input = screen.getByLabelText('Number of tickets')
    await user.clear(input)
    await user.type(input, '3')
    await user.click(screen.getByRole('button', { name: 'Seat FRONT-1' }))

    expect(
      screen.getByText(/Front-row tables require an even ticket count/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Confirm/ })).toBeDisabled()

    await user.clear(input)
    await user.type(input, '2')
    await user.click(screen.getByRole('button', { name: 'Seat FRONT-2' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(2, {
      template: 'comedy',
      seats: ['FRONT-1', 'FRONT-2'],
    })
  })
})

describe('ZoneStandBookingModal', () => {
  const stands = [
    {
      id: 'north',
      label: 'North Stand',
      tiers: [
        { id: 'lower', label: 'Lower Bowl', capacity: 20, remaining: 18 },
        { id: 'upper', label: 'Upper Tier', capacity: 20, remaining: 20 },
      ],
    },
    {
      id: 'south',
      label: 'South Stand',
      tiers: [
        { id: 'lower', label: 'Lower Bowl', capacity: 20, remaining: 0 },
        { id: 'upper', label: 'Upper Tier', capacity: 20, remaining: 0 },
      ],
    },
  ]

  function renderSports() {
    const onConfirm = vi.fn()
    render(
      <ZoneStandBookingModal
        event={event('sports')}
        availability={availability('sports', { stands })}
        submitting={false}
        onConfirm={onConfirm}
      />,
    )
    return { onConfirm, user: userEvent.setup() }
  }

  it('requires a stand and tier before confirming', async () => {
    const { user } = renderSports()

    expect(screen.getByRole('button', { name: /^Confirm/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'South Stand' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'North Stand' }))
    expect(screen.getByText(/Choose a tier/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Upper Tier' }))
    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))
  })

  it('confirms the selected stand, tier and quantity', async () => {
    const { onConfirm, user } = renderSports()

    await user.click(screen.getByRole('button', { name: 'North Stand' }))
    await user.click(screen.getByRole('button', { name: 'Upper Tier' }))
    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(2, {
      template: 'sports',
      stand: 'north',
      tier: 'upper',
    })
  })

  it('caps sports bookings at eight tickets', async () => {
    const { user } = renderSports()

    await user.click(screen.getByRole('button', { name: 'North Stand' }))
    expect(screen.getByLabelText('Number of tickets')).toHaveAttribute('max', '8')
  })

  const zones = [
    {
      id: 'fan_pit',
      label: 'Fan Pit',
      capacity: 20,
      remaining: 18,
      tags: ['Standing Only', 'Early Entry'],
    },
    {
      id: 'vip_lounge',
      label: 'VIP Lounge',
      capacity: 20,
      remaining: 20,
      tags: ['Early Entry', 'Elevated View'],
    },
  ]

  function renderConcert() {
    const onConfirm = vi.fn()
    render(
      <ZoneStandBookingModal
        event={event('concert')}
        availability={availability('concert', { zones })}
        submitting={false}
        onConfirm={onConfirm}
      />,
    )
    return { onConfirm, user: userEvent.setup() }
  }

  it('requires the fan pit standing acknowledgement', async () => {
    const { user } = renderConcert()

    await user.click(screen.getByRole('button', { name: 'Fan Pit' }))
    expect(screen.getByRole('button', { name: /^Confirm/ })).toBeDisabled()

    await user.click(
      screen.getByLabelText('I acknowledge this is a standing-only zone'),
    )
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))
  })

  it('confirms a concert zone with the acknowledgement', async () => {
    const { onConfirm, user } = renderConcert()

    await user.click(screen.getByRole('button', { name: 'Fan Pit' }))
    await user.click(
      screen.getByLabelText('I acknowledge this is a standing-only zone'),
    )
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(1, {
      template: 'concert',
      zone: 'fan_pit',
      standingOnly: true,
    })
  })
})

describe('TimeSlotBookingModal', () => {
  const timeSlots = [
    {
      id: 'morning',
      label: 'Morning (10 AM–1 PM)',
      capacity: 20,
      remaining: 20,
      started: true,
    },
    {
      id: 'evening',
      label: 'Evening (4 PM–8 PM)',
      capacity: 20,
      remaining: 18,
      started: false,
    },
  ]

  function renderSlots() {
    const onConfirm = vi.fn()
    render(
      <TimeSlotBookingModal
        event={event('festival')}
        availability={availability('festival', { timeSlots })}
        submitting={false}
        onConfirm={onConfirm}
      />,
    )
    return { onConfirm, user: userEvent.setup() }
  }

  it('disables slots that have already started', () => {
    renderSlots()

    expect(screen.getByRole('button', { name: /Morning/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Evening/ })).toBeEnabled()
    expect(screen.getByText('18 left')).toBeInTheDocument()
  })

  it('confirms the chosen entry slot', async () => {
    const { onConfirm, user } = renderSlots()

    await user.click(screen.getByRole('button', { name: /Evening/ }))
    await user.click(screen.getByRole('button', { name: 'Add one ticket' }))
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(2, {
      template: 'festival',
      timeSlot: 'evening',
    })
  })
})

describe('StandardBookingModal', () => {
  function renderConference() {
    const onConfirm = vi.fn()
    render(
      <StandardBookingModal
        event={event('conference')}
        availability={availability('conference', {
          passTypes: [
            { id: 'general', label: 'General Delegate' },
            { id: 'student', label: 'Student Pass' },
          ],
        })}
        submitting={false}
        onConfirm={onConfirm}
      />,
    )
    return { onConfirm, user: userEvent.setup() }
  }

  it('requires a pass and attendee name', async () => {
    const { user } = renderConference()

    expect(screen.getByRole('button', { name: /^Confirm/ })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Student Pass' }))
    expect(screen.getByRole('button', { name: /^Confirm/ })).toBeDisabled()

    await user.type(screen.getByLabelText('Attendee name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText(/Organization/), 'Analytical Engines')
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(screen.getByLabelText('Number of tickets')).toHaveAttribute('max', '20')
  })

  it('confirms the conference pass and attendee', async () => {
    const { onConfirm, user } = renderConference()

    await user.click(screen.getByRole('button', { name: 'Student Pass' }))
    await user.type(screen.getByLabelText('Attendee name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText(/Organization/), 'Analytical Engines')
    await user.click(screen.getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(1, {
      template: 'conference',
      passType: 'student',
      attendeeName: 'Ada Lovelace',
      organization: 'Analytical Engines',
    })
  })

  it('falls back to a note for unknown categories', async () => {
    const onConfirm = vi.fn()
    const unknown = 'webinar' as unknown as Category
    const { getByLabelText, getByRole } = render(
      <StandardBookingModal
        event={event(unknown)}
        availability={availability(unknown)}
        submitting={false}
        onConfirm={onConfirm}
      />,
    )
    const user = userEvent.setup()

    await user.type(getByLabelText('Note (optional)'), 'Wheelchair access')
    await user.click(getByRole('button', { name: /^Confirm/ }))

    expect(onConfirm).toHaveBeenCalledWith(1, {
      template: unknown,
      note: 'Wheelchair access',
    })
  })
})
