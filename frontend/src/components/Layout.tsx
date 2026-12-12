import { Link, NavLink, Outlet } from 'react-router-dom'
import { Brand } from './Brand'
import { useAuth } from '../context/AuthContext'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? 'border border-[#6CE7DD]/30 bg-[#6CE7DD]/15 text-[#FAFFB2]'
      : 'text-[#C7E6E4] hover:bg-white/5 hover:text-white'
  }`

export default function Layout() {
  const { user, isAdmin, signOut } = useAuth()

  return (
    <div className="flex min-h-screen flex-col">
      <header className="tixora-glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            aria-label="Tixora home"
            className="mr-2 rounded-xl transition hover:opacity-90"
          >
            <Brand />
          </Link>

          <nav aria-label="Main" className="flex flex-1 flex-wrap items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </nav>

          {user && (
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-[#C7E6E4] sm:inline">
                {user.name}
              </span>
              <button
                type="button"
                onClick={signOut}
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-sm text-[#F2FCFB] transition hover:border-rose-400/60 hover:bg-rose-500/15 hover:text-rose-200"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
