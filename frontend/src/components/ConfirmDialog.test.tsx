import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ConfirmDialog from './ConfirmDialog'

function setup() {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <ConfirmDialog
      open
      title="Delete event?"
      message='Are you sure you want to delete "Rock Night"? This cannot be undone.'
      confirmLabel="Yes, delete event"
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  )
  return { onConfirm, onClose, user: userEvent.setup() }
}

describe('ConfirmDialog', () => {
  it('asks before deleting and cancels without side effects', async () => {
    const { onConfirm, onClose, user } = setup()

    expect(screen.getByRole('dialog')).toHaveAccessibleName('Delete event?')
    expect(screen.getByText(/are you sure/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('deletes only after the admin confirms', async () => {
    const { onConfirm, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Yes, delete event' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
