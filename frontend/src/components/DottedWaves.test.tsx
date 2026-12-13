import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import DottedWaves from './DottedWaves'

describe('DottedWaves', () => {
  it('renders a decorative, non-interactive canvas', () => {
    const { container } = render(<DottedWaves />)

    const canvas = container.querySelector('canvas')
    expect(canvas).not.toBeNull()
    expect(canvas).toHaveAttribute('aria-hidden', 'true')
    expect(canvas).toHaveClass('pointer-events-none', 'absolute', 'inset-0')
  })

  it('applies caller classes (e.g. the login page fade mask)', () => {
    const { container } = render(<DottedWaves className="custom-fade" />)

    expect(container.querySelector('canvas')).toHaveClass('custom-fade')
  })
})
