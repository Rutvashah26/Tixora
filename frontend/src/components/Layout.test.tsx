import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import Layout from './Layout'
import { AuthProvider } from '../context/AuthContext'

function renderLayout(role: 'user' | 'admin', path = '/') {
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
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<div>Home content</div>} />
            <Route path="login" element={<div>Login content</div>} />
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
    expect(screen.getByRole('link', { name: 'Events' })).toBeInTheDocument()
  })

  it('shows the Admin link to admins', () => {
    renderLayout('admin')

    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument()
    expect(screen.getAllByText('Admin').length).toBeGreaterThan(0)
  })

  it('does not render category links in the navbar', () => {
    renderLayout('user')

    for (const label of ['Concerts', 'Sports', 'Movies', 'Conferences', 'Comedy', 'Festivals', 'Exhibitions']) {
      expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument()
    }
  })

  it('shows only the Tixora brand on the login page', () => {
    renderLayout('user', '/login')

    expect(screen.getByRole('link', { name: 'Tixora home' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Events' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'My bookings' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Login' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument()
  })
})
