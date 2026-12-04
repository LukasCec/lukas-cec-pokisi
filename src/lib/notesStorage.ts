// Reading progress of study notes, kept under its own namespaced key so it never touches
// question attempts, bookmarks or settings. Stores only IDs (never notes content or images).
// Tolerates disabled/full storage and corrupted values: falls back to an empty state.
import { useCallback, useEffect, useRef, useState } from 'react'

export const NOTES_KEY = 'pokisi.notes.v1'

export interface WeekNotesState {
  /** Section IDs that are expanded. Undefined = never touched → default (first section open). */
  open?: string[]
  /** Section IDs marked as read. */
  read: string[]
  /** Last opened section ID. */
  last: string | null
}

interface Envelope {
  v: 1
  weeks: Record<string, WeekNotesState>
}

const EMPTY_WEEK: WeekNotesState = { read: [], last: null }
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

export function parseNotesState(raw: string | null): Envelope {
  const empty: Envelope = { v: 1, weeks: {} }
  if (!raw) return empty
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null || (data as Envelope).v !== 1) return empty
    const weeks = (data as Envelope).weeks
    if (typeof weeks !== 'object' || weeks === null) return empty
    const out: Envelope = { v: 1, weeks: {} }
    for (const [k, w] of Object.entries(weeks)) {
      if (typeof w !== 'object' || w === null) continue
      out.weeks[k] = {
        open: isStrArr(w.open) ? w.open : undefined,
        read: isStrArr(w.read) ? w.read : [],
        last: typeof w.last === 'string' ? w.last : null,
      }
    }
    return out
  } catch {
    return empty
  }
}

function readAll(): Envelope {
  try {
    return parseNotesState(localStorage.getItem(NOTES_KEY))
  } catch {
    return { v: 1, weeks: {} }
  }
}

export function readWeekNotesState(week: number): WeekNotesState {
  return readAll().weeks[String(week)] ?? EMPTY_WEEK
}

function writeWeek(week: number, state: WeekNotesState): boolean {
  try {
    const all = readAll()
    all.weeks[String(week)] = state
    localStorage.setItem(NOTES_KEY, JSON.stringify(all))
    return true
  } catch {
    return false // storage disabled or full: keep working in memory
  }
}

/** Per-week notes progress with in-memory fallback. */
export function useWeekNotesState(week: number) {
  const [state, setState] = useState<WeekNotesState>(() => readWeekNotesState(week))
  const [prevWeek, setPrevWeek] = useState(week)
  if (prevWeek !== week) {
    setPrevWeek(week)
    setState(readWeekNotesState(week))
  }
  const [saveFailed, setSaveFailed] = useState(false)
  const ref = useRef(state)
  useEffect(() => {
    ref.current = state
  }, [state])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === NOTES_KEY) setState(readWeekNotesState(week))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [week])

  const update = useCallback(
    (fn: (s: WeekNotesState) => WeekNotesState) => {
      const next = fn(ref.current)
      ref.current = next
      setState(next)
      setSaveFailed(!writeWeek(week, next))
    },
    [week],
  )
  return { state, update, saveFailed }
}
