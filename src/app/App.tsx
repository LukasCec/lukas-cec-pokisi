import { useEffect, useLayoutEffect, useRef } from 'react'
import { HashRouter, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { EmptyState } from '../components/ui/Panel'
import { useApplyTheme } from '../hooks/useTheme'
import { AdditionalTests } from '../pages/AdditionalTests'
import { Dashboard } from '../pages/Dashboard'
import { Practice } from '../pages/Practice'
import { QuestionPage } from '../pages/QuestionPage'
import { Review } from '../pages/Review'
import { Saved } from '../pages/Saved'
import { Settings } from '../pages/Settings'
import { WeekDetail } from '../pages/WeekDetail'
import { WeekNotes } from '../pages/WeekNotes'
import { WeekPractice } from '../pages/WeekPractice'
import { ErrorBoundary } from './ErrorBoundary'
import { StoreProvider, useStore } from './StoreProvider'

/** Scroll to top on new navigation, restore previous position on back/forward. */
function ScrollManager() {
  const location = useLocation()
  const navType = useNavigationType()
  const positions = useRef(new Map<string, number>())
  useEffect(() => {
    const key = location.key
    const map = positions.current
    return () => {
      map.set(key, window.scrollY)
    }
  }, [location.key])
  useLayoutEffect(() => {
    if (navType === 'POP') {
      const y = positions.current.get(location.key)
      if (y !== undefined) window.scrollTo(0, y)
    } else {
      window.scrollTo(0, 0)
    }
  }, [location.key, navType])
  return null
}

function ThemeSync() {
  const { state } = useStore()
  useApplyTheme(state.settings.theme)
  return null
}

function NotFound() {
  return <EmptyState title="Stránka neexistuje">Skontroluj adresu alebo sa vráť na prehľad.</EmptyState>
}

export function AppRoutes() {
  const location = useLocation()
  return (
    <AppLayout>
      <ErrorBoundary>
        {/* Keyed by path: every page change replays the enter animation. */}
        <div key={location.pathname} className="anim-page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/week/:weekId" element={<WeekDetail />} />
          <Route path="/week/:weekId/notes" element={<WeekNotes />} />
          <Route path="/week/:weekId/practice/:pool" element={<WeekPractice />} />
          <Route path="/additional-tests" element={<AdditionalTests />} />
          <Route path="/additional-tests/:scope" element={<AdditionalTests />} />
          <Route path="/practice/:weekId" element={<Practice />} />
          <Route path="/question/:id" element={<QuestionPage />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/review" element={<Review />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </div>
      </ErrorBoundary>
    </AppLayout>
  )
}

export function App() {
  return (
    <StoreProvider>
      <ThemeSync />
      <HashRouter>
        <ScrollManager />
        <AppRoutes />
      </HashRouter>
    </StoreProvider>
  )
}
