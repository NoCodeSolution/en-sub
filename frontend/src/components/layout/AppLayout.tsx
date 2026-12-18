import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useUiPreferencesStore } from '../../stores/uiPreferencesStore'
import { AmbientBackground } from '../effects/AmbientBackground'

const NAV_ITEMS = [
  {
    to: '/',
    end: true,
    label: 'Home',
    icon: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />,
  },
  {
    to: '/discover',
    end: false,
    label: 'Discover',
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m16 16 5 5M11 7l2 4-4 2 2-6z" />
      </>
    ),
  },
  {
    to: '/series',
    end: false,
    label: 'Series',
    icon: (
      <>
        <rect x="3" y="4" width="18" height="14" rx="2" />
        <path d="M8 21h8M12 18v3M9 8l6 3-6 3z" />
      </>
    ),
  },
  {
    to: '/library',
    end: false,
    label: 'Library',
    icon: <path d="M4 5h16v15H4zM8 3v4m8-4v4M8 11h8M8 15h5" />,
  },
  {
    to: '/player',
    end: false,
    label: 'Player',
    icon: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="m10 8 6 4-6 4z" />
      </>
    ),
  },
  {
    to: '/settings',
    end: false,
    label: 'Settings',
    icon: (
      <>
        <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2z" />
      </>
    ),
  },
] as const

export function AppLayout() {
  const location = useLocation()
  const ambientEnabled = useUiPreferencesStore((state) => state.ambientEnabled)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <>
      <AmbientBackground enabled={ambientEnabled} />
      <div className="app">
        <aside className="sidebar">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">
              V
            </span>
            <span className="brand-name">violet</span>
          </Link>
          <nav className="nav" aria-label="Основная навигация">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? 'active' : undefined)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {item.icon}
                </svg>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="side-bottom">
            <Link className="profile-mini" to="/profile">
              <span className="avatar">M</span>
              <span className="user-name">
                Maksim
                <br />
                <small className="muted">Personal space</small>
              </span>
              <span className="chev">›</span>
            </Link>
          </div>
        </aside>
        <main className="main">
          <header className="topbar">
            <Tooltip>
              <TooltipTrigger asChild>
                <label className="search opacity-70" title="Этап 2">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m16 16 5 5" />
                  </svg>
                  <input
                    placeholder="Search movies, series..."
                    autoComplete="off"
                    disabled
                    aria-label="Поиск по каталогу (появится на этапе 2)"
                  />
                  <span className="tag shrink-0">Этап 2</span>
                </label>
              </TooltipTrigger>
              <TooltipContent>Этап 2</TooltipContent>
            </Tooltip>
          </header>
          <div key={location.pathname} className="route-fade">
            <Outlet />
          </div>
        </main>
      </div>
    </>
  )
}
