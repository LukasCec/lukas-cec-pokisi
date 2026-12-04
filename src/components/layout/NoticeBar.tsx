import { AlertTriangle, Info, X } from 'lucide-react'
import { useStore } from '../../app/StoreProvider'
import { DATA_ISSUES } from '../../data/registry'

export function NoticeBar() {
  const { notices, dismissNotice } = useStore()
  return (
    <div className="space-y-2 empty:hidden" aria-live="polite">
      {DATA_ISSUES.length > 0 && (
        <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-100">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle aria-hidden className="h-4 w-4" /> Chyba v banke otázok – chybný súbor nebol načítaný
          </p>
          <ul className="mt-1 list-disc pl-6">
            {DATA_ISSUES.slice(0, 12).map((i, k) => (
              <li key={k}>
                <code>{i.file}</code>
                {i.questionId && <> · {i.questionId}</>}: {i.message}
              </li>
            ))}
            {DATA_ISSUES.length > 12 && <li>… a ďalších {DATA_ISSUES.length - 12}</li>}
          </ul>
        </div>
      )}
      {notices.map((n) => (
        <div
          key={n.id}
          className={`mb-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${
            n.tone === 'warning'
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100'
              : 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-100'
          }`}
        >
          {n.tone === 'warning' ? <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> : <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}
          <p className="flex-1">{n.text}</p>
          <button type="button" onClick={() => dismissNotice(n.id)} className="-m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg" aria-label="Zavrieť upozornenie">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
