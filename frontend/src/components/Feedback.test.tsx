import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EmptyState, SkeletonGrid } from './Feedback'

describe('SkeletonGrid', () => {
  it('renders placeholder cards while events load', () => {
    const { container } = render(<SkeletonGrid count={3} />)

    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(3)
  })
})

describe('EmptyState', () => {
  it('offers a quick action when filters hide every event', async () => {
    const onReset = vi.fn()
    const user = userEvent.setup()
    render(
      <EmptyState
        title="No events match your filters"
        message="Try a different name, venue, category or date."
        action={<button onClick={onReset}>Reset filters</button>}
      />,
    )

    expect(screen.getByText('No events match your filters')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))

    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
