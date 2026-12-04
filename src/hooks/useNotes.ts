import { useEffect, useState } from 'react'
import { loadNotes, type LoadedNotes } from '../data/notes'

export type NotesLoad = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & LoadedNotes)

/** Lazily loads (and validates) the notes of one week. */
export function useNotes(week: number | undefined): NotesLoad {
  const [state, setState] = useState<{ week: number; load: NotesLoad } | null>(null)

  useEffect(() => {
    if (week === undefined) return
    let alive = true
    loadNotes(week).then(
      (r) => alive && setState({ week, load: { status: 'ready', ...r } }),
      (e: unknown) => alive && setState({ week, load: { status: 'error', message: e instanceof Error ? e.message : String(e) } }),
    )
    return () => {
      alive = false
    }
  }, [week])

  return state && state.week === week ? state.load : { status: 'loading' }
}
