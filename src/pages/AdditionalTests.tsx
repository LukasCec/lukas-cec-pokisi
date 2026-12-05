import { ArrowLeft, BarChart3, ChevronDown, ClipboardList, FileQuestion, Layers, PlayCircle, RotateCcw, Timer, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { Button, buttonClass } from '../components/ui/Button'
import { Collapse } from '../components/ui/Collapse'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FilterGroup } from '../components/ui/FilterGroup'
import { EmptyState, PageHeader, Panel, ProgressBar } from '../components/ui/Panel'
import { ALL_DIFFICULTIES, DIFFICULTY_LABELS, topicLabel } from '../data/labels'
import { ADDITIONAL_QUESTIONS, ADDITIONAL_WEEKS, CATEGORY_LABELS, getQuestionWeek, getWeek } from '../data/registry'
import { useLastAttempts } from '../hooks/useStudy'
import { useStartSession } from '../hooks/useStartSession'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { matchesFilters } from '../lib/mixedQueue'
import { progressStats } from '../lib/stats'
import type { Difficulty, Question, QuestionType } from '../types/question'
import type { SessionFilters } from '../types/session'

const LABEL = CATEGORY_LABELS.additional
const THEORY_TYPES: QuestionType[] = ['theory_single', 'theory_multi', 'true_false']
const GRAPH_TYPES: QuestionType[] = ['graph_multi']

type KindKey = 'all' | 'theory' | 'graph'
const KIND_LABELS: Record<KindKey, string> = { all: 'Všetky typy', theory: 'Iba teória', graph: 'Iba grafy' }
const KIND_TYPES: Record<KindKey, QuestionType[]> = { all: [], theory: THEORY_TYPES, graph: GRAPH_TYPES }
const COUNTS = ['10', '20', '40', 'all'] as const
type OnlyKey = 'all' | 'saved' | 'wrong'
const ONLY_LABELS: Record<OnlyKey, string> = {
  all: 'Všetky otázky',
  saved: 'Iba uložené',
  wrong: 'Iba nesprávne/čiastočne zodpovedané (posledná odpoveď)',
}
const FILTER_KEYS = ['kind', 'count', 'topic', 'difficulty', 'only'] as const

/** Questions of a scope: a week id with a Ďalšie testy bank, or "mixed" (all such weeks). */
export function additionalScopeQuestions(scope: string | undefined): Question[] | null {
  if (scope === 'mixed') return ADDITIONAL_QUESTIONS.slice()
  const w = ADDITIONAL_WEEKS.find((x) => x.id === scope)
  return w ? w.additional : null
}

function scopeTitle(scope: string): string {
  if (scope === 'mixed') return `Zmiešaný test ${ADDITIONAL_WEEKS.map((w) => `Week ${w.week}`).join(' + ')}`
  const w = getWeek(scope)
  return w ? `Week ${w.week} – ${w.title}` : scope
}

/** Balanced selection: week × (graph | not graph). */
const stratum = (q: Question) => `${getQuestionWeek(q.id)?.week ?? 0}|${q.type === 'graph_multi' ? 'graph' : 'theory'}`

function plural(n: number): string {
  return n === 1 ? 'otázka' : n >= 2 && n <= 4 ? 'otázky' : 'otázok'
}

/** /additional-tests and /additional-tests/:scope */
export function AdditionalTests() {
  const { scope } = useParams()
  return scope ? <AdditionalScope scope={scope} /> : <AdditionalOverview />
}

function AdditionalOverview() {
  const { state, dispatch } = useStore()
  const last = useLastAttempts()
  const [confirmReset, setConfirmReset] = useState(false)
  const allIds = ADDITIONAL_QUESTIONS.map((q) => q.id)
  const answeredAny = allIds.some((id) => last.has(id))

  if (ADDITIONAL_WEEKS.length === 0) {
    return (
      <EmptyState icon={<FileQuestion className="h-10 w-10" />} title="Ďalšie testy zatiaľ nie sú k dispozícii">
        Banky sa načítajú automaticky zo súborov <code>questions/additional/weekNN.json</code>.
      </EmptyState>
    )
  }

  const cards = [
    ...ADDITIONAL_WEEKS.map((w) => ({ scope: w.id, title: `Week ${w.week} – ${w.title}`, qs: w.additional, icon: ClipboardList })),
    ...(ADDITIONAL_WEEKS.length > 1
      ? [{ scope: 'mixed', title: scopeTitle('mixed'), qs: ADDITIONAL_QUESTIONS as Question[], icon: Layers }]
      : []),
  ]

  return (
    <div className="space-y-5">
      <PageHeader title={LABEL}>
        Samostatná banka testových otázok s grafmi (čiarové, stĺpcové aj obrázkové) a teóriou. Nie je súčasťou Exam Practice, General
        Knowledge ani All Questions – výsledky sa evidujú zvlášť.
      </PageHeader>

      <div className="anim-stagger grid gap-4 md:grid-cols-3">
        {cards.map(({ scope, title, qs, icon: Icon }) => {
          const stats = progressStats(
            qs.map((q) => q.id),
            state.attempts,
            last,
          )
          const graphs = qs.filter((q) => q.type === 'graph_multi').length
          return (
            <Panel key={scope} className="flex flex-col gap-3">
              <h2 className="flex items-start gap-2 font-semibold">
                <Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span className="min-w-0">{title}</span>
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                <strong className="text-slate-900 tabular-nums dark:text-slate-100">{qs.length}</strong> {plural(qs.length)} · grafy{' '}
                <span className="tabular-nums">{graphs}</span> · teória <span className="tabular-nums">{qs.length - graphs}</span>
              </p>
              <ProgressBar value={(stats.answered / Math.max(1, qs.length)) * 100} label={`Zodpovedané ${stats.answered} z ${qs.length}, zvládnuté ${stats.mastered}`} />
              <Link to={`/additional-tests/${scope}`} className={buttonClass('primary', 'mt-auto')}>
                <PlayCircle aria-hidden className="h-5 w-5" /> Vybrať režim a začať
              </Link>
            </Panel>
          )
        })}
      </div>

      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Reset vymaže iba históriu odpovedí v sekcii {LABEL}. Exam Practice, General Knowledge a uložené otázky ostanú.
        </p>
        <Button variant="ghost" onClick={() => setConfirmReset(true)} disabled={!answeredAny}>
          <Trash2 aria-hidden className="h-4 w-4" /> Resetovať pokrok – {LABEL}
        </Button>
      </Panel>

      <ConfirmDialog
        open={confirmReset}
        title={`Resetovať pokrok – ${LABEL}?`}
        confirmLabel="Resetovať"
        tone="danger"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false)
          dispatch({ type: 'resetQuestions', questionIds: allIds, dropActiveSource: 'additional' })
        }}
      >
        Vymaže sa história odpovedí na {allIds.length} otázok sekcie {LABEL} (aj rozpracovaný pokus z tejto sekcie). Ostatné kategórie a uložené
        otázky sa nezmenia.
      </ConfirmDialog>
    </div>
  )
}

const tabClass = (active: boolean) =>
  `inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
    active ? 'bg-indigo-600 text-white dark:bg-indigo-500' : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
  }`

function ScopeTabs({ current }: { current: string }) {
  const items = [...ADDITIONAL_WEEKS.map((w) => ({ id: w.id, label: `Week ${w.week}`, n: w.additional.length }))]
  if (ADDITIONAL_WEEKS.length > 1) items.push({ id: 'mixed', label: 'Oba týždne', n: ADDITIONAL_QUESTIONS.length })
  return (
    <nav aria-label={`Rozsah – ${LABEL}`} className="-mx-1 overflow-x-auto px-1">
      <div className="flex w-max gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        {items.map((it) => (
          <NavLink key={it.id} to={`/additional-tests/${it.id}`} className={tabClass(current === it.id)} aria-current={current === it.id ? 'page' : undefined}>
            {it.label} <span className="tabular-nums opacity-75">({it.n})</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string
  options: { value: T; label: string; disabled?: boolean }[]
  value: T
  onChange: (v: T) => void
}) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={`inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-3 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-500 ${
              value === o.value
                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950 dark:text-indigo-100'
                : 'border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800'
            } ${o.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function AdditionalScope({ scope }: { scope: string }) {
  const { state, dispatch } = useStore()
  const last = useLastAttempts()
  const f = useUrlFilters(FILTER_KEYS)
  const { start, dialog, error } = useStartSession()
  const filtersId = useId()
  const minutesId = useId()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const qs = additionalScopeQuestions(scope)

  if (!qs) {
    return (
      <EmptyState icon={<FileQuestion className="h-10 w-10" />} title={`Pre tento výber nie sú ${LABEL}`}>
        Ďalšie testy existujú iba pre {ADDITIONAL_WEEKS.map((w) => `Week ${w.week}`).join(' a ') || 'žiadny týždeň'}.
        <div className="mt-4">
          <Link to="/additional-tests" className={buttonClass('secondary')}>
            Späť na {LABEL}
          </Link>
        </div>
      </EmptyState>
    )
  }

  const kindParam = f.getOne('kind')
  const kind: KindKey = kindParam === 'theory' || kindParam === 'graph' ? kindParam : 'all'
  const onlyParam = f.getOne('only')
  const only: OnlyKey = onlyParam === 'saved' || onlyParam === 'wrong' ? onlyParam : 'all'
  const filters: SessionFilters = {
    topics: f.get('topic'),
    types: KIND_TYPES[kind],
    difficulties: f.get('difficulty') as Difficulty[],
    origins: [],
    only,
  }
  const onlyIds =
    only === 'saved'
      ? new Set(qs.filter((q) => state.saved[q.id] !== undefined).map((q) => q.id))
      : only === 'wrong'
        ? new Set(qs.filter((q) => last.get(q.id) && !last.get(q.id)!.fullyCorrect).map((q) => q.id))
        : undefined
  const filtered = qs.filter((q) => matchesFilters(q, { ...filters, ids: onlyIds }))
  const countParam = f.getOne('count')
  const requested = countParam && countParam !== 'all' && /^\d+$/.test(countParam) ? Number(countParam) : null
  const size = requested ? Math.min(requested, filtered.length) : filtered.length

  const byKind = { all: qs.length, theory: qs.filter((q) => THEORY_TYPES.includes(q.type)).length, graph: qs.filter((q) => q.type === 'graph_multi').length }
  const topics = new Map<string, number>()
  const diffs = new Map<Difficulty, number>()
  for (const q of qs.filter((q) => matchesFilters(q, { types: KIND_TYPES[kind] }))) {
    topics.set(q.topic, (topics.get(q.topic) ?? 0) + 1)
    diffs.set(q.difficulty, (diffs.get(q.difficulty) ?? 0) + 1)
  }
  const advancedCount = filters.topics.length + filters.difficulties.length + (only !== 'all' ? 1 : 0)
  const stats = progressStats(
    qs.map((q) => q.id),
    state.attempts,
    last,
  )
  const { settings } = state
  const title = scopeTitle(scope)
  const shortScope = scope === 'mixed' ? 'zmiešaný' : `Week ${getWeek(scope)?.week ?? scope}`

  const begin = (mode: 'practice' | 'test') =>
    start({
      mode,
      source: { kind: 'additional', scope },
      label: `${LABEL} · ${shortScope}${kind !== 'all' ? ` · ${KIND_LABELS[kind].toLowerCase()}` : ''} – ${mode === 'test' ? 'skúška' : 'učenie'} (${size})`,
      questions: qs,
      filters,
      ids: onlyIds,
      limit: size < filtered.length ? size : undefined,
      stratum,
      timeLimitMinutes: mode === 'test' && settings.timerEnabled ? settings.timerMinutes : null,
    })

  return (
    <div className="space-y-5">
      {dialog}
      <Link to="/additional-tests" className={buttonClass('ghost', '-ml-3')}>
        <ArrowLeft aria-hidden className="h-4 w-4" /> {LABEL}
      </Link>
      <PageHeader title={`${LABEL} · ${title}`}>
        {scope === 'mixed'
          ? 'Vyvážený výber z oboch týždňov aj medzi teóriou a grafmi, bez opakovania otázok v jednom pokuse.'
          : 'Grafové a teoretické otázky k tomuto týždňu. Výsledky sa evidujú oddelene od Exam Practice a General Knowledge.'}
      </PageHeader>
      <ScopeTabs current={scope} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="space-y-4 lg:col-span-2">
          <Segmented<KindKey>
            legend="Typy otázok"
            value={kind}
            onChange={(v) => f.set('kind', v === 'all' ? null : v)}
            options={(['all', 'theory', 'graph'] as const).map((k) => ({
              value: k,
              label: `${KIND_LABELS[k]} (${byKind[k]})`,
              disabled: byKind[k] === 0,
            }))}
          />
          <Segmented<(typeof COUNTS)[number]>
            legend="Počet otázok"
            value={requested && COUNTS.includes(String(requested) as (typeof COUNTS)[number]) && requested < filtered.length ? (String(requested) as (typeof COUNTS)[number]) : 'all'}
            onChange={(v) => f.set('count', v === 'all' ? null : v)}
            options={COUNTS.map((c) => ({
              value: c,
              label: c === 'all' ? `Všetky (${filtered.length})` : c,
              disabled: c !== 'all' && Number(c) >= filtered.length,
            }))}
          />
        </Panel>
        <Panel className="space-y-3">
          <h2 className="font-semibold">Tvoj pokrok</h2>
          <p className="text-sm">
            {qs.length} {plural(qs.length)} · zodpovedané {stats.answered} · zvládnuté {stats.mastered}
          </p>
          <ProgressBar value={(stats.answered / Math.max(1, qs.length)) * 100} label={`Pokrytie – ${LABEL}`} />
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
              Ďalšie filtre
              {advancedCount > 0 && (
                <span className="rounded-full bg-indigo-100 px-2 text-xs font-semibold text-indigo-800 tabular-nums dark:bg-indigo-950 dark:text-indigo-200">
                  aktívne: {advancedCount}
                </span>
              )}
            </button>
          </h2>
          <p className="text-sm" aria-live="polite">
            Vybrané: <strong className="tabular-nums">{size}</strong> z {filtered.length} vyhovujúcich ({qs.length} v banke)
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
              legend="Obtiažnosť"
              options={ALL_DIFFICULTIES.filter((d) => diffs.has(d)).map((d) => ({ value: d, label: DIFFICULTY_LABELS[d], count: diffs.get(d) }))}
              selected={filters.difficulties}
              onToggle={(v) => f.toggle('difficulty', v)}
            />
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Výber z tejto banky</span>
                <select
                  value={only}
                  onChange={(e) => f.set('only', e.target.value === 'all' ? null : e.target.value)}
                  className="min-h-11 max-w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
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
                  <RotateCcw aria-hidden className="h-4 w-4" /> Zrušiť výber
                </Button>
              )}
            </div>
          </div>
        </Collapse>
      </Panel>

      {filtered.length === 0 ? (
        <EmptyState title="Výberu nezodpovedá žiadna otázka">
          {only === 'saved' ? 'Z tejto banky zatiaľ nemáš uložené otázky.' : only === 'wrong' ? 'Žiadna otázka z tejto banky nemá nesprávnu poslednú odpoveď.' : 'Skús zmeniť filtre.'}
          <div className="mt-3">
            <Button onClick={f.reset}>Zrušiť výber</Button>
          </div>
        </EmptyState>
      ) : (
        <div className="anim-stagger grid gap-4 md:grid-cols-2">
          <Panel className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <PlayCircle aria-hidden className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Režim učenia
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Každú otázku vyhodnotíš hneď po odoslaní a uvidíš vysvetlenie každej možnosti.
            </p>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-indigo-600"
                checked={settings.shuffleQuestions}
                onChange={(e) => dispatch({ type: 'setSettings', patch: { shuffleQuestions: e.target.checked } })}
              />
              Náhodné poradie (grafy, teória a pravda/nepravda sa striedajú)
            </label>
            <Button variant="primary" className="mt-auto" onClick={() => begin('practice')}>
              Začať učenie ({size} {plural(size)})
            </Button>
          </Panel>
          <Panel className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <Timer aria-hidden className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Skúškový režim
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Správne odpovede a vysvetlenia uvidíš až po odovzdaní celého testu. Po teste môžeš zopakovať chybné otázky.
            </p>
            <div className="flex flex-wrap items-end gap-3">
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
              <BarChart3 aria-hidden className="h-5 w-5" /> Začať skúšku ({size} {plural(size)})
            </Button>
          </Panel>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}
