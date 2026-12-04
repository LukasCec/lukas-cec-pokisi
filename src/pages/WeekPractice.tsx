import { ArrowLeft, ChevronDown, FileQuestion, GraduationCap, PlayCircle, RotateCcw, Timer } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { Button, buttonClass } from '../components/ui/Button'
import { Collapse } from '../components/ui/Collapse'
import { FilterGroup } from '../components/ui/FilterGroup'
import { EmptyState, PageHeader, Panel, ProgressBar } from '../components/ui/Panel'
import { ALL_DIFFICULTIES, ALL_ORIGINS, ALL_TYPES, DIFFICULTY_LABELS, ORIGIN_LABELS, TYPE_LABELS, topicLabel } from '../data/labels'
import { POOL_DESCRIPTIONS, POOL_LABELS, getWeek, isPoolKey, poolQuestions, type PoolKey } from '../data/registry'
import { useLastAttempts } from '../hooks/useStudy'
import { useStartSession } from '../hooks/useStartSession'
import { PoolTabs } from '../components/week/PoolTabs'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { matchesFilters } from '../lib/mixedQueue'
import { progressStats } from '../lib/stats'
import type { Difficulty, Origin, Question, QuestionType } from '../types/question'
import type { SessionFilters } from '../types/session'

const FILTER_KEYS = ['topic', 'type', 'difficulty', 'origin', 'only'] as const
const ONLY_LABELS: Record<SessionFilters['only'], string> = {
  all: 'Všetky otázky',
  saved: 'Iba uložené',
  wrong: 'Iba s chybnou/čiastočnou poslednou odpoveďou',
  unanswered: 'Iba nikdy nezodpovedané',
}

function countBy<T extends string>(qs: readonly Question[], key: (q: Question) => T): Map<T, number> {
  const m = new Map<T, number>()
  for (const q of qs) m.set(key(q), (m.get(key(q)) ?? 0) + 1)
  return m
}

/** Filters + start of one practice pool of a week: /week/:weekId/practice/:pool */
export function WeekPractice() {
  const { weekId, pool: poolParam } = useParams()
  const week = getWeek(weekId)
  const pool: PoolKey | null = isPoolKey(poolParam) ? poolParam : null
  const { state, dispatch } = useStore()
  const last = useLastAttempts()
  const f = useUrlFilters(FILTER_KEYS)
  const { start, dialog, error } = useStartSession()
  const sizeId = useId()
  const minutesId = useId()
  const filtersId = useId()
  // Filters panel is collapsed by default.
  const [filtersOpen, setFiltersOpen] = useState(false)

  if (!week || !pool) {
    return (
      <EmptyState icon={<FileQuestion className="h-10 w-10" />} title={week ? 'Neznáma kategória otázok' : 'Týždeň neexistuje'}>
        <Link to="/" className="text-indigo-700 underline dark:text-indigo-300">
          Späť na prehľad
        </Link>
      </EmptyState>
    )
  }

  const qs = poolQuestions(week, pool)
  const poolLabel = POOL_LABELS[pool]
  const header = (
    <>
      <Link to={`/week/${week.id}`} className={buttonClass('ghost', '-ml-3')}>
        <ArrowLeft aria-hidden className="h-4 w-4" /> Week {week.week}: {week.title}
      </Link>
      <PageHeader title={`${poolLabel} · Week ${week.week}`}>{POOL_DESCRIPTIONS[pool]}</PageHeader>
      <PoolTabs weekId={week.id} current={pool} />
    </>
  )

  if (qs.length === 0) {
    const folder = pool === 'general' ? 'general' : 'exam'
    return (
      <div className="space-y-5">
        {header}
        <EmptyState icon={<GraduationCap className="h-10 w-10" />} title="Otázky zatiaľ neboli pridané">
          Pre túto kategóriu ešte nie sú otázky. Keď pribudne súbor{' '}
          <code>questions/{folder}/week{String(week.week).padStart(2, '0')}.json</code>, zobrazia sa tu automaticky.
          {week.issues.length > 0 && <p className="mt-2 text-red-700 dark:text-red-300">Súbor existuje, ale neprešiel validáciou – pozri chybové hlásenie hore.</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link to={`/week/${week.id}`} className={buttonClass('secondary')}>
              Späť na Week {week.week}
            </Link>
          </div>
        </EmptyState>
      </div>
    )
  }

  const only = (f.getOne('only') as SessionFilters['only'] | null) ?? 'all'
  const filters: SessionFilters = {
    topics: f.get('topic'),
    types: f.get('type') as QuestionType[],
    difficulties: f.get('difficulty') as Difficulty[],
    origins: f.get('origin') as Origin[],
    only: only in ONLY_LABELS ? only : 'all',
  }
  const onlyIds = (() => {
    if (filters.only === 'saved') return new Set(qs.filter((q) => state.saved[q.id] !== undefined).map((q) => q.id))
    if (filters.only === 'wrong') return new Set(qs.filter((q) => last.get(q.id) && !last.get(q.id)!.fullyCorrect).map((q) => q.id))
    if (filters.only === 'unanswered') return new Set(qs.filter((q) => !last.has(q.id)).map((q) => q.id))
    return undefined
  })()
  const activeFilterCount =
    filters.topics.length + filters.types.length + filters.difficulties.length + filters.origins.length + (filters.only !== 'all' ? 1 : 0)
  const filtered = qs.filter((q) => matchesFilters(q, { ...filters, ids: onlyIds }))
  const stats = progressStats(
    qs.map((q) => q.id),
    state.attempts,
    last,
  )
  const topics = countBy(qs, (q) => q.topic)
  const types = countBy(qs, (q) => q.type)
  const diffs = countBy(qs, (q) => q.difficulty)
  const origins = countBy(qs, (q) => q.origin)
  const { settings } = state
  const testSize = Math.min(settings.testSize, filtered.length)

  const begin = (mode: 'practice' | 'test') =>
    start({
      mode,
      source: { kind: 'week', weekId: week.id, pool },
      label: `Week ${week.week} · ${poolLabel} – ${mode === 'test' ? `simulácia (${testSize})` : 'tréning'}`,
      questions: qs,
      filters,
      ids: onlyIds,
      limit: mode === 'test' ? testSize : undefined,
      timeLimitMinutes: mode === 'test' && settings.timerEnabled ? settings.timerMinutes : null,
    })

  return (
    <div className="space-y-5">
      {dialog}
      {header}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="space-y-3 lg:col-span-2">
          <h2 className="font-semibold">Témy</h2>
          <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {[...topics].map(([t, n]) => (
              <li key={t} className="flex justify-between gap-2 border-b border-slate-100 py-1 dark:border-slate-800">
                <span className="min-w-0">{topicLabel(t)}</span>
                <span className="text-slate-500 tabular-nums dark:text-slate-400">{n}</span>
              </li>
            ))}
          </ul>
          {week.week === 1 && pool !== 'general' && <p className="text-xs text-slate-500 dark:text-slate-400">
            Nie všetko je oficiálna téma Week 1 – „doplnková prax“ (Pandas/NumPy, OHE, ColumnTransformer, rozmery) vychádza z opisov študentov.
          </p>}
        </Panel>
        <Panel className="space-y-3">
          <h2 className="font-semibold">Tvoj pokrok</h2>
          <p className="text-sm">
            {qs.length} otázok · zodpovedané {stats.answered} · zvládnuté {stats.mastered}
          </p>
          <ProgressBar value={(stats.answered / Math.max(1, qs.length)) * 100} label={`Pokrytie – ${poolLabel}`} />
        </Panel>
      </div>

      <Panel className={filtersOpen ? 'space-y-4' : ''}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls={filtersId}
              onClick={() => setFiltersOpen((v) => !v)}
              className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-semibold transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronDown aria-hidden className={`h-5 w-5 transition-transform duration-300 ${filtersOpen ? 'rotate-180' : ''}`} />
              Filtre
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-indigo-100 px-2 text-xs font-semibold text-indigo-800 tabular-nums dark:bg-indigo-950 dark:text-indigo-200">
                  aktívne: {activeFilterCount}
                </span>
              )}
            </button>
          </h2>
          <p className="text-sm" aria-live="polite">
            Po filtrovaní: <strong className="tabular-nums">{filtered.length}</strong> z {qs.length} otázok
          </p>
        </div>
        <Collapse open={filtersOpen} id={filtersId}>
        <div className="space-y-4 p-0.5">
        <FilterGroup
          legend="Téma"
          options={[...topics].map(([t, n]) => ({ value: t, label: topicLabel(t), count: n }))}
          selected={filters.topics}
          onToggle={(v) => f.toggle('topic', v)}
        />
        <FilterGroup
          legend="Typ otázky"
          options={ALL_TYPES.filter((t) => types.has(t)).map((t) => ({ value: t, label: TYPE_LABELS[t], count: types.get(t) }))}
          selected={filters.types}
          onToggle={(v) => f.toggle('type', v)}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <FilterGroup
            legend="Obtiažnosť"
            options={ALL_DIFFICULTIES.filter((d) => diffs.has(d)).map((d) => ({ value: d, label: DIFFICULTY_LABELS[d], count: diffs.get(d) }))}
            selected={filters.difficulties}
            onToggle={(v) => f.toggle('difficulty', v)}
          />
          <FilterGroup
            legend="Pôvod"
            options={ALL_ORIGINS.filter((o) => origins.has(o)).map((o) => ({ value: o, label: ORIGIN_LABELS[o], count: origins.get(o) }))}
            selected={filters.origins}
            onToggle={(v) => f.toggle('origin', v)}
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Výber</span>
            <select
              value={filters.only}
              onChange={(e) => f.set('only', e.target.value === 'all' ? null : e.target.value)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
            >
              {Object.entries(ONLY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {f.active && (
            <Button variant="ghost" onClick={f.reset}>
              <RotateCcw aria-hidden className="h-4 w-4" /> Zrušiť filtre
            </Button>
          )}
        </div>
        </div>
        </Collapse>
      </Panel>

      {filtered.length === 0 ? (
        <EmptyState title="Filtru nezodpovedá žiadna otázka">
          Skús zmeniť alebo zrušiť filtre.
          <div className="mt-3">
            <Button onClick={f.reset}>Zrušiť filtre</Button>
          </div>
        </EmptyState>
      ) : (
        <div className="anim-stagger grid gap-4 md:grid-cols-2">
          <Panel className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <PlayCircle aria-hidden className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Trénovať
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Všetkých {filtered.length} vybraných otázok. Každú vyhodnotíš tlačidlom a hneď uvidíš vysvetlenie.
            </p>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-indigo-600"
                checked={settings.shuffleQuestions}
                onChange={(e) => dispatch({ type: 'setSettings', patch: { shuffleQuestions: e.target.checked } })}
              />
              Premiešať poradie (inak poradie z banky; rovnaké formy nejdú po sebe, ak sa dá)
            </label>
            <Button variant="primary" className="mt-auto" onClick={() => begin('practice')}>
              Začať tréning
            </Button>
          </Panel>
          <Panel className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <Timer aria-hidden className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Simulácia testu
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Riešenia až po odovzdaní. Vyvážený výber naprieč témami. Počet a časovač sú tréningové návrhy, nie oficiálne pravidlá Moodle.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label htmlFor={sizeId} className="text-sm">
                <span className="mb-1 block">Počet otázok</span>
                <input
                  id={sizeId}
                  type="number"
                  min={1}
                  max={filtered.length}
                  value={settings.testSize}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value))
                    if (Number.isFinite(n) && n >= 1) dispatch({ type: 'setSettings', patch: { testSize: Math.min(n, 500) } })
                  }}
                  className="min-h-11 w-24 rounded-lg border border-slate-300 bg-white px-3 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-indigo-600"
                  checked={settings.timerEnabled}
                  onChange={(e) => dispatch({ type: 'setSettings', patch: { timerEnabled: e.target.checked } })}
                />
                Časovač
              </label>
              {settings.timerEnabled && (
                <label htmlFor={minutesId} className="text-sm">
                  <span className="mb-1 block">Minút</span>
                  <input
                    id={minutesId}
                    type="number"
                    min={1}
                    max={600}
                    value={settings.timerMinutes}
                    onChange={(e) => {
                      const n = Math.round(Number(e.target.value))
                      if (Number.isFinite(n) && n >= 1) dispatch({ type: 'setSettings', patch: { timerMinutes: Math.min(n, 600) } })
                    }}
                    className="min-h-11 w-24 rounded-lg border border-slate-300 bg-white px-3 tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
              )}
            </div>
            <Button variant="primary" className="mt-auto" onClick={() => begin('test')}>
              Začať simuláciu ({testSize} {testSize === 1 ? 'otázka' : testSize < 5 ? 'otázky' : 'otázok'})
            </Button>
          </Panel>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <p className="text-sm">
        <Link to={`/week/${week.id}`} className={buttonClass('ghost', '-ml-3')}>
          ← Späť na Week {week.week}
        </Link>
      </p>
    </div>
  )
}
