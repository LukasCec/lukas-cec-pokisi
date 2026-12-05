import { BookOpenText, ClipboardList } from 'lucide-react'
import { NavLink } from 'react-router'
import { POOL_KEYS, POOL_LABELS, getWeek, poolQuestions, type PoolKey } from '../../data/registry'

const tabClass = (active: boolean) =>
  `inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
    active ? 'bg-indigo-600 text-white dark:bg-indigo-500' : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
  }`

/** Switch between Study Notes and the question pools of one week. */
export function PoolTabs({ weekId, current }: { weekId: string; current: PoolKey | 'notes' }) {
  const week = getWeek(weekId)
  if (!week) return null
  return (
    <nav aria-label={`Časti Week ${week.week}`} className="-mx-1 overflow-x-auto px-1">
      <div className="flex w-max gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <NavLink to={`/week/${week.id}/notes`} className={tabClass(current === 'notes')} aria-current={current === 'notes' ? 'page' : undefined}>
          <BookOpenText aria-hidden className="h-4 w-4" /> Poznámky
        </NavLink>
        {POOL_KEYS.map((p) => (
          <NavLink
            key={p}
            to={`/week/${week.id}/practice/${p}`}
            className={tabClass(current === p)}
            aria-current={current === p ? 'page' : undefined}
          >
            {POOL_LABELS[p]} <span className="tabular-nums opacity-75">({poolQuestions(week, p).length})</span>
          </NavLink>
        ))}
        {week.additional.length > 0 && (
          <NavLink to={`/additional-tests/${week.id}`} className={`${tabClass(false)} border-l border-slate-200 dark:border-slate-800`}>
            <ClipboardList aria-hidden className="h-4 w-4" /> Ďalšie testy <span className="tabular-nums opacity-75">({week.additional.length})</span>
          </NavLink>
        )}
      </div>
    </nav>
  )
}
