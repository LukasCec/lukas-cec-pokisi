import { Flag } from 'lucide-react'
import type { ResultStatus } from '../../types/attempt'

export interface NavItem {
  id: string
  answered: boolean
  flagged: boolean
  /** Only when the solution may be shown. */
  status?: ResultStatus
}

const STATUS_STYLE: Record<ResultStatus, string> = {
  correct: 'border-green-500 bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200',
  partial: 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  incorrect: 'border-red-500 bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200',
  unanswered: 'border-slate-300 border-dashed bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300',
}
const STATUS_SR: Record<ResultStatus, string> = {
  correct: 'správne',
  partial: 'čiastočne',
  incorrect: 'nesprávne',
  unanswered: 'nezodpovedané',
}
const STATUS_MARK: Record<ResultStatus, string> = { correct: '✓', partial: '½', incorrect: '✗', unanswered: '–' }

export function QuestionNavigator({ items, current, onSelect }: { items: NavItem[]; current: number; onSelect: (i: number) => void }) {
  return (
    <nav aria-label="Čísla otázok">
      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
        {items.map((it, i) => {
          const base = it.status
            ? STATUS_STYLE[it.status]
            : it.answered
              ? 'border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950 dark:text-indigo-100'
              : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          const desc = [it.status ? STATUS_SR[it.status] : it.answered ? 'zodpovedané' : 'bez odpovede', it.flagged ? 'označené na neskôr' : '']
            .filter(Boolean)
            .join(', ')
          return (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`Otázka ${i + 1}: ${desc}`}
                className={`relative flex h-11 w-full items-center justify-center rounded-md border text-sm font-semibold tabular-nums ${base} ${
                  i === current ? 'ring-2 ring-indigo-600 ring-offset-1 ring-offset-white dark:ring-indigo-400 dark:ring-offset-slate-950' : ''
                }`}
              >
                {i + 1}
                {it.status && <span aria-hidden className="absolute right-0.5 bottom-0 text-[10px] leading-none">{STATUS_MARK[it.status]}</span>}
                {it.flagged && <Flag aria-hidden className="absolute top-0.5 right-0.5 h-3 w-3 text-indigo-600 dark:text-indigo-300" />}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
