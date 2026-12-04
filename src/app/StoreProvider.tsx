import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { getQuestion } from '../data/registry'
import {
  KEYS,
  parseActive,
  parseAttempts,
  parseSaved,
  parseSettings,
  readSlice,
  writeSlice,
  type SliceKey,
} from '../lib/storage'
import { reducer, type Action, type StudyState } from './store'

export interface Notice {
  id: string
  tone: 'warning' | 'info'
  text: string
}

interface StoreContextValue {
  state: StudyState
  dispatch: (a: Action) => void
  notices: Notice[]
  dismissNotice: (id: string) => void
}

const StoreContext = createContext<StoreContextValue | null>(null)

const known = (id: string) => getQuestion(id) !== undefined

function hydrate(): { state: StudyState; problems: string[] } {
  const saved = readSlice('saved', parseSaved)
  const attempts = readSlice('attempts', parseAttempts)
  const settings = readSlice('settings', parseSettings)
  const active = readSlice('active', (d) => parseActive(d, known))
  const problems = [saved, attempts, settings, active].map((r) => r.problem).filter((p): p is string => !!p)
  return {
    state: { saved: saved.value, attempts: attempts.value, settings: settings.value, active: active.value },
    problems: [...new Set(problems)],
  }
}

const SLICES: SliceKey[] = ['saved', 'attempts', 'active', 'settings']

export function StoreProvider({ children }: { children: ReactNode }) {
  // Hydrate synchronously once, so the first render already shows stored data
  // and we never overwrite storage with empty defaults.
  const [initial] = useState(hydrate)
  const [state, dispatch] = useReducer(reducer, initial.state)
  const [notices, setNotices] = useState<Notice[]>(() =>
    initial.problems.map((text, i) => ({ id: `hydrate-${i}`, tone: 'warning' as const, text })),
  )
  const persisted = useRef<StudyState>(initial.state)

  const addNotice = useCallback((n: Omit<Notice, 'id'>) => {
    setNotices((prev) => (prev.some((p) => p.text === n.text) ? prev : [...prev, { ...n, id: `${Date.now()}-${prev.length}` }]))
  }, [])
  const dismissNotice = useCallback((id: string) => setNotices((prev) => prev.filter((n) => n.id !== id)), [])

  // Persist only slices that actually changed since the last write/hydration.
  useEffect(() => {
    for (const key of SLICES) {
      if (state[key] === persisted.current[key]) continue
      const err = writeSlice(key, state[key])
      if (err) addNotice({ tone: 'warning', text: err })
    }
    persisted.current = state
  }, [state, addNotice])

  // Cross-tab synchronisation via the storage event.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const slice = SLICES.find((k) => KEYS[k] === e.key)
      if (!slice && e.key !== null) return
      const fresh = hydrate().state
      const current = persisted.current
      for (const k of slice ? [slice] : SLICES) {
        persisted.current = { ...persisted.current, [k]: fresh[k] }
        if (k === 'saved') dispatch({ type: 'replace', slice: 'saved', value: fresh.saved })
        if (k === 'attempts') dispatch({ type: 'replace', slice: 'attempts', value: fresh.attempts })
        if (k === 'settings') dispatch({ type: 'replace', slice: 'settings', value: fresh.settings })
        if (k === 'active') {
          if (current.active && fresh.active?.id !== current.active.id)
            addNotice({ tone: 'info', text: 'Rozpracovaný pokus bol zmenený v inej karte prehliadača. Zobrazuje sa jeho najnovší stav.' })
          dispatch({ type: 'replace', slice: 'active', value: fresh.active })
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [addNotice])

  const value = useMemo(() => ({ state, dispatch, notices, dismissNotice }), [state, notices, dismissNotice])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}
