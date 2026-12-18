import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useUiPreferencesStore } from '../../stores/uiPreferencesStore'
import { AmbientBackground } from '../effects/AmbientBackground'
import {
  RouteTransitionContext,
  type NavigateTransitionOptions,
} from './route-transition-context'

const LEAVE_DELAY_MS = 240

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
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [draftSearch, setDraftSearch] = useState('')
  const ambientEnabled = useUiPreferencesStore((state) => state.ambientEnabled)
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const navigateTo = useCallback(
    (to: string, options?: NavigateTransitionOptions) => {
      const target = new URL(to, window.location.href)
      if (
        !options?.state &&
        target.pathname === location.pathname &&
        target.search === location.search &&
        target.hash === location.hash
      ) {
        return
      }
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current)
        leaveTimerRef.current = null
      }
      const reduceMotion =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      if (reduceMotion || target.pathname === location.pathname) {
        navigate(to, options)
        return
      }
      document.body.classList.add('is-leaving')
      leaveTimerRef.current = setTimeout(() => {
        leaveTimerRef.current = null
        navigate(to, options)
        setTimeout(() => {
          document.body.classList.remove('is-leaving')
        }, 30)
      }, LEAVE_DELAY_MS)
    },
    [location.pathname, location.search, location.hash, navigate],
  )

  useEffect(() => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current)
      leaveTimerRef.current = null
    }
    document.body.classList.remove('is-leaving')
    window.scrollTo(0, 0)
  }, [location.pathname, location.search, location.hash])

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current)
      }
      document.body.classList.remove('is-leaving')
    }
  }, [])

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      if (!(event.target instanceof Element)) {
        return
      }
      const link = event.target.closest('a[href]')
      if (!link || link.hasAttribute('download')) {
        return
      }
      const targetAttr = link.getAttribute('target')?.trim().toLowerCase()
      if (targetAttr && targetAttr !== '_self') {
        return
      }
      const href = link.getAttribute('href')
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
        return
      }
      const target = new URL(href, window.location.href)
      if (target.origin !== window.location.origin) {
        return
      }
      if (
        target.pathname === location.pathname &&
        target.search === location.search &&
        target.hash === location.hash
      ) {
        event.preventDefault()
        return
      }
      event.preventDefault()
      navigateTo(target.pathname + target.search + target.hash)
    }
    document.addEventListener('click', handleDocumentClick, true)
    return () => document.removeEventListener('click', handleDocumentClick, true)
  }, [location.pathname, location.search, location.hash, navigateTo])

  const transitionValue = useMemo(() => ({ navigateTo }), [navigateTo])
  const onDiscover = location.pathname === '/discover'
  const searchValue = onDiscover ? (searchParams.get('q') ?? '') : draftSearch

  const handleSearchChange = (value: string) => {
    if (onDiscover) {
      const next = new URLSearchParams(searchParams)
      if (value) {
        next.set('q', value)
      } else {
        next.delete('q')
      }
      setSearchParams(next, { replace: true })
    } else {
      setDraftSearch(value)
    }
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') {
      return
    }
    event.preventDefault()
    const q = event.currentTarget.value.trim()
    if (onDiscover) {
      const next = new URLSearchParams(searchParams)
      if (q) next.set('q', q)
      else next.delete('q')
      setSearchParams(next, { replace: false })
      return
    }
    navigateTo(`/discover${q ? `?q=${encodeURIComponent(q)}` : ''}`)
    setDraftSearch('')
  }

  return (
    <RouteTransitionContext.Provider value={transitionValue}>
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
            <label className="search" htmlFor="globalSearch">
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
                id="globalSearch"
                type="search"
                placeholder={onDiscover ? 'Search by title or genre…' : 'Search movies, series… (Enter → Discover)'}
                autoComplete="off"
                value={searchValue}
                onChange={(event) => handleSearchChange(event.currentTarget.value)}
                onKeyDown={handleSearchKeyDown}
              />
            </label>
          </header>
          <div key={location.pathname} className="route-fade">
            <Outlet />
          </div>
        </main>
      </div>
    </RouteTransitionContext.Provider>
  )
}
