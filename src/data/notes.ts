// Study notes registry. Each src/data/notes/weekNN.json becomes its own lazily loaded
// chunk (import.meta.glob without eager), so the base64 images never land in the main bundle.
import type { StudyNotes } from '../types/notes'
import { validateNotes, type NotesIssue } from './validateNotes'

const loaders = import.meta.glob<unknown>('./notes/week*.json', { import: 'default' })

const byWeek = new Map<number, () => Promise<unknown>>()
for (const [path, load] of Object.entries(loaders)) {
  const m = /week(\d+)\.json$/.exec(path)
  if (m) byWeek.set(Number(m[1]), load)
}

/** Weeks that have a notes file (known at build time, without loading it). */
export const NOTES_WEEKS: readonly number[] = [...byWeek.keys()].sort((a, b) => a - b)

export interface LoadedNotes {
  notes: StudyNotes | null
  issues: NotesIssue[]
}

const cache = new Map<number, Promise<LoadedNotes>>()

export function loadNotes(week: number): Promise<LoadedNotes> {
  const load = byWeek.get(week)
  if (!load) return Promise.resolve({ notes: null, issues: [] })
  let p = cache.get(week)
  if (!p) {
    const file = `week${String(week).padStart(2, '0')}.json`
    p = load().then((raw) => {
      const { notes, issues } = validateNotes(raw, file)
      if (notes && notes.week !== week) issues.push({ file, path: '$.week', message: `Súbor patrí k Week ${notes.week}.` })
      if (issues.length && import.meta.env.DEV) console.warn(`[notes] ${file}:`, issues)
      return { notes, issues }
    })
    // A failed chunk download must be retryable.
    p.catch(() => cache.delete(week))
    cache.set(week, p)
  }
  return p
}
