import { ArrowRight, BookOpenText, ClipboardList, ExternalLink, FileQuestion, GraduationCap, Layers, Lightbulb, Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { buttonClass } from '../components/ui/Button'
import { EmptyState, PageHeader, Panel, ProgressBar } from '../components/ui/Panel'
import { POOL_DESCRIPTIONS, POOL_LABELS, getWeek, poolQuestions, type PoolKey, type WeekEntry } from '../data/registry'
import { useNotes } from '../hooks/useNotes'
import { useLastAttempts } from '../hooks/useStudy'
import { useWeekNotesState } from '../lib/notesStorage'
import { progressStats } from '../lib/stats'

const POOL_ICONS: Record<PoolKey, ReactNode> = {
  general: <Lightbulb aria-hidden className="h-5 w-5" />,
  exam: <Target aria-hidden className="h-5 w-5" />,
  all: <Layers aria-hidden className="h-5 w-5" />,
}

function PoolCard({ week, pool }: { week: WeekEntry; pool: PoolKey }) {
  const { state } = useStore()
  const last = useLastAttempts()
  const qs = poolQuestions(week, pool)
  const stats = progressStats(
    qs.map((q) => q.id),
    state.attempts,
    last,
  )
  const empty = qs.length === 0
  return (
    <Panel className={`flex flex-col gap-3 ${pool === 'all' ? 'border-dashed' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-indigo-50 p-2 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">{POOL_ICONS[pool]}</div>
        <div className="min-w-0">
          <h2 className="font-semibold">{POOL_LABELS[pool]}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{POOL_DESCRIPTIONS[pool]}</p>
        </div>
      </div>
      {empty ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Pripravuje sa – otázky tejto kategórie zatiaľ neboli pridané.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm">
            <strong className="tabular-nums">{qs.length}</strong> otázok · zodpovedané <span className="tabular-nums">{stats.answered}</span> ·
            zvládnuté <span className="tabular-nums">{stats.mastered}</span>
          </p>
          <ProgressBar value={(stats.answered / qs.length) * 100} label={`Pokrytie ${POOL_LABELS[pool]} Week ${week.week}`} />
        </div>
      )}
      <Link
        to={`/week/${week.id}/practice/${pool}`}
        className={buttonClass(empty ? 'secondary' : pool === 'all' ? 'secondary' : 'primary', 'mt-auto')}
        aria-label={`${POOL_LABELS[pool]} – Week ${week.week}`}
      >
        {empty ? 'Zobraziť' : 'Trénovať / test'} <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </Panel>
  )
}

function NotesCard({ week }: { week: WeekEntry }) {
  const load = useNotes(week.hasNotes ? week.week : undefined)
  const { state } = useWeekNotesState(week.week)
  if (!week.hasNotes) {
    return (
      <Panel className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <BookOpenText aria-hidden className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Poznámky / Study Notes
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Poznámky k tomuto týždňu zatiaľ nie sú k dispozícii.</p>
      </Panel>
    )
  }
  const notes = load.status === 'ready' ? load.notes : null
  const total = notes?.sections.length ?? 0
  const read = notes ? notes.sections.filter((s) => state.read.includes(s.id)).length : 0
  return (
    <Panel className="flex flex-col gap-3 md:col-span-2 xl:col-span-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <BookOpenText aria-hidden className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold">Poznámky / Study Notes</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Kompletné učebné poznámky: vysvetlenia, kód, porovnania správneho a nesprávneho postupu, tabuľky, grafy a riešené príklady.
            </p>
            <p className="mt-1 text-sm" aria-live="polite">
              {load.status === 'loading' && <span className="text-slate-500">Načítavam…</span>}
              {load.status === 'error' && <span className="text-red-700 dark:text-red-300">Poznámky sa nepodarilo načítať.</span>}
              {notes && (
                <>
                  {total} sekcií · prečítané <span className="tabular-nums">{read}</span> / {total}
                </>
              )}
            </p>
          </div>
        </div>
        <Link to={`/week/${week.id}/notes`} className={buttonClass('primary', 'shrink-0')}>
          {read > 0 ? 'Pokračovať v čítaní' : 'Otvoriť poznámky'} <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
      {notes && total > 0 && <ProgressBar value={(read / total) * 100} label={`Prečítané sekcie poznámok Week ${week.week}`} />}
    </Panel>
  )
}

/** Week overview: notes + separate question categories. */
export function WeekDetail() {
  const { weekId } = useParams()
  const week = getWeek(weekId)

  if (!week) {
    return (
      <EmptyState icon={<FileQuestion className="h-10 w-10" />} title="Týždeň neexistuje">
        <Link to="/" className="text-indigo-700 underline dark:text-indigo-300">
          Späť na prehľad
        </Link>
      </EmptyState>
    )
  }

  if (week.pending) {
    return (
      <div>
        <PageHeader title={`Week ${week.week}: ${week.title}`} />
        <EmptyState icon={<GraduationCap className="h-10 w-10" />} title="Otázky zatiaľ neboli pridané">
          Tento týždeň sa pripravuje. Keď pribudnú poznámky alebo otázky (napr.{' '}
          <code>questions/exam/week{String(week.week).padStart(2, '0')}.json</code>), zobrazia sa tu automaticky.
          {week.issues.length > 0 && <p className="mt-2 text-red-700 dark:text-red-300">Súbor existuje, ale neprešiel validáciou – pozri chybové hlásenie hore.</p>}
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader title={`Week ${week.week}: ${week.title}`}>{week.description}</PageHeader>
      <div className="anim-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <NotesCard week={week} />
        <PoolCard week={week} pool="general" />
        <PoolCard week={week} pool="exam" />
        <PoolCard week={week} pool="all" />
      </div>
      {week.additional.length > 0 && (
        <Link
          to={`/additional-tests/${week.id}`}
          className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm transition-colors hover:bg-white dark:border-slate-700 dark:hover:bg-slate-900"
        >
          <ClipboardList aria-hidden className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span className="font-semibold">Ďalšie testy</span>
          <span className="text-slate-600 dark:text-slate-400">
            {week.additional.length} otázok s grafmi a teóriou – samostatná sekcia, nezapočítava sa do All Questions
          </span>
          <ArrowRight aria-hidden className="ml-auto h-4 w-4 text-indigo-700 dark:text-indigo-300" />
        </Link>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Kategórie sú oddelené: General Knowledge a Exam Practice majú vlastné testy a pokrok. All Questions je ich spojenie – každá otázka sa
        počíta iba raz.
      </p>
      {week.sources.length > 0 && (
        <Panel className="space-y-2">
          <h2 className="font-semibold">Oficiálne zdroje týždňa</h2>
          <ul className="space-y-1 text-sm">
            {week.sources.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-start gap-1 text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300"
                >
                  <ExternalLink aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 dark:text-slate-400">Zdroje sú metadáta týždňa, nie garantovaný zdroj každej autorskej otázky.</p>
        </Panel>
      )}
      <p className="text-sm">
        <Link to="/" className={buttonClass('ghost', '-ml-3')}>
          ← Späť na prehľad
        </Link>
      </p>
    </div>
  )
}
