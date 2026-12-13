import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SearchFilters from './SearchFilters'
import { todayLocalDate } from '../lib/format'

function setup() {
  const onSearch = vi.fn()
  const onReset = vi.fn()
  render(<SearchFilters onSearch={onSearch} onReset={onReset} busy={false} />)
  return { onSearch, onReset, user: userEvent.setup() }
}

describe('SearchFilters', () => {
  it('offers one name-or-venue search with date and price range filters', () => {
    setup()

    expect(screen.getByLabelText('Name or venue')).toBeInTheDocument()
    for (const tab of [
      'All',
      'Concert',
      'Sports',
      'Movies',
      'Conference',
      'Comedy',
      'Festival',
      'Exhibition',
    ]) {
      expect(screen.getByRole('button', { name: tab })).toBeInTheDocument()
    }
    expect(screen.getByLabelText('From date')).toBeInTheDocument()
    expect(screen.getByLabelText('To date')).toBeInTheDocument()
    expect(screen.getByLabelText('Min price')).toBeInTheDocument()
    expect(screen.getByLabelText('Max price')).toBeInTheDocument()
  })

  it('sends a combined query, category, date range and price range', async () => {
    const { onSearch, user } = setup()

    await user.type(screen.getByLabelText('Name or venue'), '  grand arena  ')
    await user.click(screen.getByRole('button', { name: 'Concert' }))
    fireEvent.change(screen.getByLabelText('From date'), {
      target: { value: '2030-01-02' },
    })
    fireEvent.change(screen.getByLabelText('To date'), {
      target: { value: '2030-01-10' },
    })
    fireEvent.change(screen.getByLabelText('Min price'), {
      target: { value: '40' },
    })
    fireEvent.change(screen.getByLabelText('Max price'), {
      target: { value: '120' },
    })
    await user.click(screen.getByRole('button', { name: 'Search' }))

    expect(onSearch).toHaveBeenCalledWith({
      q: 'grand arena',
      category: 'concert',
      from: '2030-01-02T00:00:00Z',
      to: '2030-01-10T23:59:59Z',
      minPrice: '40',
      maxPrice: '120',
    })
  })

  it('clears every field and calls onReset', async () => {
    const { onReset, user } = setup()

    await user.type(screen.getByLabelText('Name or venue'), 'rock')
    await user.click(screen.getByRole('button', { name: 'Movies' }))
    fireEvent.change(screen.getByLabelText('From date'), {
      target: { value: '2030-02-01' },
    })
    fireEvent.change(screen.getByLabelText('Min price'), {
      target: { value: '40' },
    })
    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Name or venue')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('From date')).toHaveValue('')
    expect(screen.getByLabelText('Min price')).toHaveValue(null)
  })

  it('disables the search button while a search is running', () => {
    render(<SearchFilters onSearch={vi.fn()} onReset={vi.fn()} busy />)

    expect(screen.getByRole('button', { name: 'Searching…' })).toBeDisabled()
  })

  it('does not allow dates before today', () => {
    setup()

    expect(screen.getByLabelText('From date')).toHaveAttribute('min', todayLocalDate())
    expect(screen.getByLabelText('To date')).toHaveAttribute('min', todayLocalDate())
  })

  it('searches automatically as the name or venue is typed', () => {
    vi.useFakeTimers()
    const { onSearch } = setup()

    fireEvent.change(screen.getByLabelText('Name or venue'), {
      target: { value: 'arena' },
    })
    vi.advanceTimersByTime(400)

    expect(onSearch).toHaveBeenCalledWith(expect.objectContaining({ q: 'arena' }))
    vi.useRealTimers()
  })

  it('keeps the To date on or after the chosen From date', () => {
    setup()
    fireEvent.change(screen.getByLabelText('From date'), {
      target: { value: '2099-05-01' },
    })

    expect(screen.getByLabelText('To date')).toHaveAttribute('min', '2099-05-01')
  })
})
