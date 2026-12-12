import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  Drama,
  LayoutGrid,
  LogOut,
  Mic,
  Music2,
  Presentation,
  Shield,
  Tent,
  Ticket,
  Trophy,
} from 'lucide-react'
import { Brand } from './Brand'
import { useAuth } from '../context/AuthContext'

const categories = [
  { label: 'All Events', value: '', icon: LayoutGrid },
  { label: 'Concerts', value: 'concert', icon: Music2 },
  { label: 'Sports', value: 'sports', icon: Trophy },
  { label: 'Theatre', value: 'theatre', icon: Drama },
  { label: 'Conferences', value: 'conference', icon: Presentation },
  { label: 'Comedy', value: 'comedy', icon: Mic },
  { label: 'Festivals', value: 'festival', icon: Tent },
]

const tabBase =
  'flex shrink-0 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition'

export default function Layout() {
  const { user, isAdmin, signOut } = useAuth()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const currentCategory = searchParams.get('category') ?? ''

  const onHome = pathname === '/'

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2.5 sm:gap-4 sm:px-6">
          <Link
            to="/"
            aria-label="Tixora home"
            className="mr-1 shrink-0 rounded-2xl transition hover:opacity-90"
          >
            <Brand />
          </Link>

          <nav
            aria-label="Main"
            className="flex flex-1 items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {categories.map(({ label, value, icon: Icon }) => {
              const active = onHome && currentCategory === value
              return (
                <Link
                  key={label}
                  to={value ? `/?category=${value}` : '/'}
                  aria-current={active ? 'page' : undefined}
                  className={`${tabBase} ${active ? 'bg-cyan-400/10 text-cyan-300' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                  {label}
                </Link>
              )
            })}

            <span className="mx-1 h-8 w-px shrink-0 bg-white/10" aria-hidden="true" />

            <NavLink
              to="/bookings"
              className={({ isActive }) =>
                `${tabBase} ${isActive ? 'bg-cyan-400/10 text-cyan-300' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'}`
              }
            >
              <Ticket className="h-4 w-4" strokeWidth={1.8} />
              My bookings
            </NavLink>

            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `${tabBase} ${isActive ? 'bg-cyan-400/10 text-cyan-300' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'}`
                }
              >
                <Shield className="h-4 w-4" strokeWidth={1.8} />
                Admin
              </NavLink>
            )}
          </nav>

          {user ? (
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden max-w-32 items-center gap-1.5 truncate rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 md:inline-flex">
                <CalendarDays className="h-3.5 w-3.5 text-cyan-300" />
                {user.name}
              </span>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
              >
                Log in
              </Link>
              <Link to="/register" className="btn-primary px-3 py-1.5 text-xs">
                Register
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
