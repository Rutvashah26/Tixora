import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  Drama,
  Images,
  LayoutGrid,
  LogOut,
  Mic,
  Music2,
  Presentation,
  Shield,
  Tent,
  Ticket,
  Trophy,
  UserRound,
} from 'lucide-react'
import { Brand } from './Brand'
import { useAuth } from '../context/AuthContext'

const categories = [
  { label: 'All Events', value: '', icon: LayoutGrid },
  { label: 'Concerts', value: 'concert', icon: Music2 },
  { label: 'Sports', value: 'sports', icon: Trophy },
  { label: 'Movies', value: 'theatre', icon: Drama },
  { label: 'Conferences', value: 'conference', icon: Presentation },
  { label: 'Comedy', value: 'comedy', icon: Mic },
  { label: 'Festivals', value: 'festival', icon: Tent },
  { label: 'Exhibitions', value: 'exhibition', icon: Images },
]

export default function Layout() {
  const { user, isAdmin, signOut } = useAuth()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const currentCategory = searchParams.get('category') ?? ''

  const onHome = pathname === '/'

  return (
    <div className="flex min-h-screen flex-col">
      <header
        className={`sticky top-0 z-40 backdrop-blur-xl ${
          onHome
            ? 'bg-[#f7f4f1]/80'
            : 'border-b border-black/6 bg-[#faf8f5]/88'
        }`}
      >
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 py-3.5 sm:px-7">
          <nav aria-label="Main" className="flex items-center gap-0.5 sm:gap-1">
            <NavLink
              to="/"
              end
              aria-label="Events"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'nav-link-active' : ''}`
              }
            >
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span className="hidden sm:inline">Events</span>
            </NavLink>
            <NavLink
              to="/bookings"
              aria-label="My bookings"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'nav-link-active' : ''}`
              }
            >
              <Ticket className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span className="hidden sm:inline">My bookings</span>
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                aria-label="Admin"
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'nav-link-active' : ''}`
                }
              >
                <Shield className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span className="hidden sm:inline">Admin</span>
              </NavLink>
            )}
          </nav>

          <Link
            to="/"
            aria-label="Tixora home"
            className="justify-self-center rounded-md px-1 transition hover:opacity-80"
          >
            <Brand className="text-[24px] sm:text-[26px]" />
          </Link>

          {user ? (
            <div className="flex min-w-0 items-center justify-end gap-2">
              <span className="hidden max-w-40 items-center gap-1.5 truncate rounded-full border border-black/8 bg-white/90 px-3 py-1.5 text-xs font-medium text-[#2c2a32] shadow-xs md:inline-flex">
                <UserRound className="h-3.5 w-3.5 text-[#524e5b]" />
                {user.name}
              </span>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-semibold text-[#2c2a32] shadow-xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2 sm:gap-3">
              <Link
                to="/register"
                className="hidden text-[13px] font-medium text-[#4c4854] transition hover:text-[#111115] sm:inline"
              >
                Register
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-black/10 bg-white px-4 py-2 text-[13px] font-semibold text-[#141418] shadow-[0_2px_10px_-4px_rgba(20,20,24,0.25)] transition hover:bg-[#fbf9f8] sm:px-5"
              >
                Login
              </Link>
            </div>
          )}
        </div>

        <nav
          aria-label="Categories"
          className={`mx-auto w-full max-w-[1320px] items-center gap-1 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] sm:justify-center sm:px-7 [&::-webkit-scrollbar]:hidden ${
            onHome ? 'hidden' : 'flex'
          }`}
        >
          {categories.map(({ label, value, icon: Icon }) => {
            const active = onHome && currentCategory === value
            return (
              <Link
                key={label}
                to={value ? `/?category=${value}` : '/'}
                aria-current={active ? 'page' : undefined}
                className={`category-chip ${
                  active ? 'category-chip-active' : 'category-chip-idle'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                {label}
              </Link>
            )
          })}
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
