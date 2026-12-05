import { BookmarkCheck, ClipboardList, GraduationCap, LayoutDashboard, Menu, Moon, RotateCcw, Settings as SettingsIcon, Sun, SunMoon, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useStore } from '../../app/StoreProvider'
import { ADDITIONAL_WEEKS, WEEKS } from '../../data/registry'
import { useLastAttempts } from '../../hooks/useStudy'
import { reviewIds } from '../../lib/stats'
import type { Theme } from '../../types/session'
import { NoticeBar } from './NoticeBar'

const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }
const THEME_LABEL: Record<Theme, string> = { system: 'Systémový režim', light: 'Svetlý režim', dark: 'Tmavý režim' }

function ThemeToggle() {
  const { state, dispatch } = useStore()
  const t = state.settings.theme
  const Icon = t === 'light' ? Sun : t === 'dark' ? Moon : SunMoon
  return (
    <button
      type="button"
      onClick={() => dispatch({ type: 'setSettings', patch: { theme: NEXT_THEME[t] } })}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
      aria-label={`Téma: ${THEME_LABEL[t]}. Prepnúť na ${THEME_LABEL[NEXT_THEME[t]]}`}
    >
      <Icon aria-hidden className="h-5 w-5" />
      <span>{THEME_LABEL[t]}</span>
    </button>
  )
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { state } = useStore()
  const last = useLastAttempts()
  const savedCount = Object.keys(state.saved).length
  const reviewCount = reviewIds(last).length
  const link = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
        : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
    }`
  const count = (n: number) =>
    n > 0 ? <span className="ml-auto rounded-full bg-slate-200 px-2 text-xs tabular-nums dark:bg-slate-700">{n}</span> : null
  return (
    <nav aria-label="Hlavná navigácia" className="flex flex-col gap-1">
      <NavLink to="/" end className={link} onClick={onNavigate}>
        <LayoutDashboard aria-hidden className="h-5 w-5" /> Prehľad
      </NavLink>
      {ADDITIONAL_WEEKS.length > 0 && (
        <NavLink to="/additional-tests" className={link} onClick={onNavigate}>
          <ClipboardList aria-hidden className="h-5 w-5" /> Ďalšie testy
        </NavLink>
      )}
      <NavLink to="/saved" className={link} onClick={onNavigate}>
        <BookmarkCheck aria-hidden className="h-5 w-5" /> Uložené {count(savedCount)}
      </NavLink>
      <NavLink to="/review" className={link} onClick={onNavigate}>
        <RotateCcw aria-hidden className="h-5 w-5" /> Na zopakovanie {count(reviewCount)}
      </NavLink>
      <NavLink to="/settings" className={link} onClick={onNavigate}>
        <SettingsIcon aria-hidden className="h-5 w-5" /> Nastavenia
      </NavLink>
      <p className="mt-4 mb-1 px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Týždne</p>
      {WEEKS.map((w) => (
        <NavLink key={w.id} to={`/week/${w.id}`} className={link} onClick={onNavigate}>
          <span className="w-14 shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400">Week {w.week}</span>
          <span className={`truncate ${w.pending ? 'text-slate-500 dark:text-slate-500' : ''}`}>{w.title}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <NavLink to="/" className="flex min-h-11 items-center gap-2 rounded-lg font-semibold tracking-tight">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
        <GraduationCap aria-hidden className="h-5 w-5" />
      </span>
      POK-ISI Study Lab
    </NavLink>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  // The menu is open only for the path it was opened on, so any navigation (incl. back/forward) closes it.
  const location = useLocation()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const menuOpen = openAt === location.pathname
  const setMenuOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === 'function' ? v(menuOpen) : v
    setOpenAt(next ? location.pathname : null)
  }

  return (
    <div className="min-h-dvh lg:flex">
      <a href="#main" className="sr-only z-50 rounded bg-indigo-600 px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Preskočiť na obsah
      </a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-slate-200 bg-white px-4 py-5 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <Brand />
        <NavItems />
        <div className="mt-auto">
          <ThemeToggle />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <Brand />
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            {menuOpen ? <X aria-hidden className="h-6 w-6" /> : <Menu aria-hidden className="h-6 w-6" />}
            <span className="sr-only">{menuOpen ? 'Zavrieť menu' : 'Otvoriť menu'}</span>
          </button>
        </div>
        {menuOpen && (
          <div id="mobile-menu" className="anim-drop max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-200 px-3 py-3 dark:border-slate-800">
            <NavItems onNavigate={() => setMenuOpen(false)} />
            <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <ThemeToggle />
            </div>
          </div>
        )}
      </header>

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-3 py-5 outline-none sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto w-full max-w-6xl">
          <NoticeBar />
          {children}
        </div>
      </main>
    </div>
  )
}
