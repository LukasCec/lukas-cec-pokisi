import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useStore } from '../../app/StoreProvider'

export function BookmarkButton({ questionId, compact = false }: { questionId: string; compact?: boolean }) {
  const { state, dispatch } = useStore()
  const saved = state.saved[questionId] !== undefined
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? 'Odstrániť z uložených' : 'Uložiť otázku'}
      onClick={() => dispatch({ type: 'toggleSaved', questionId, now: Date.now() })}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${
        saved
          ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950 dark:text-indigo-200'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
      }`}
    >
      {saved ? <BookmarkCheck aria-hidden className="h-5 w-5" /> : <Bookmark aria-hidden className="h-5 w-5" />}
      {!compact && <span className="hidden sm:inline">{saved ? 'Uložené' : 'Uložiť'}</span>}
    </button>
  )
}
