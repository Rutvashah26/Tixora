import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import Layout from './Layout'
import { AuthProvider } from '../context/AuthContext'

function renderLayout(role: 'user' | 'admin') {
  localStorage.setItem('ticket_booking_token', 'test-token')
  localStorage.setItem(
    'ticket_booking_user',
    JSON.stringify({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      role,
      createdAt: '2030-01-01T00:00:00Z',
    }),
  )
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<div>Home content</div>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('admin navigation visibility', () => {
  it('hides the Admin link from normal users', () => {
    renderLayout('user')

    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All Events' })).toBeInTheDocument()
  })

  it('shows the Admin link to admins', () => {
    renderLayout('admin')

    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument()
    expect(screen.getAllByText('Admin').length).toBeGreaterThan(0)
  })

  it('offers every quick category link', () => {
    renderLayout('user')

    for (const label of [
      'All Events',
      'Concerts',
      'Sports',
      'Movies',
      'Conferences',
      'Comedy',
      'Festivals',
      'Exhibitions',
    ]) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
    }
  })
})
