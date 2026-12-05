import { BookmarkX, PlayCircle, Search } from 'lucide-react'
import { useLocation } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { QuestionListItem } from '../components/quiz/QuestionListItem'
import { Button } from '../components/ui/Button'
import { EmptyState, PageHeader } from '../components/ui/Panel'
import { ALL_DIFFICULTIES, ALL_TYPES, DIFFICULTY_LABELS, TYPE_LABELS, topicLabel } from '../data/labels'
import { EVERY_QUESTION, getQuestion, getQuestionWeek } from '../data/registry'
import { useLastAttempts } from '../hooks/useStudy'
import { useStartSession } from '../hooks/useStartSession'
import { useUrlFilters } from '../hooks/useUrlFilters'
import type { Question } from '../types/question'

const dateFmt = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'short', timeStyle: 'short' })
const KEYS = ['q', 'week', 'topic', 'type', 'difficulty', 'sort'] as const

export function Saved() {
  const { state, dispatch } = useStore()
  const last = useLastAttempts()
  const location = useLocation()
  const f = useUrlFilters(KEYS)
  const { start, dialog } = useStartSession()

  // Unknown IDs (e.g. removed from the bank) are ignored in the UI but kept in storage.
  const savedQs = Object.entries(state.saved)
    .map(([id, savedAt]) => ({ q: getQuestion(id), savedAt, week: getQuestionWeek(id)?.week }))
    .filter((x): x is { q: Question; savedAt: number; week: number } => !!x.q && x.week !== undefined)

  const search = (f.getOne('q') ?? '').trim().toLowerCase()
  const week = f.getOne('week')
  const topic = f.getOne('topic')
  const type = f.getOne('type')
  const difficulty = f.getOne('difficulty')
  const sort = f.getOne('sort') ?? 'date'

  const list = savedQs
    .filter(({ q, week: w }) => {
      if (week && String(w) !== week) return false
      if (topic && q.topic !== topic) return false
      if (type && q.type !== type) return false
      if (difficulty && q.difficulty !== difficulty) return false
      if (search && !`${q.prompt} ${q.id} ${'code' in q ? (q.code ?? '') : ''}`.toLowerCase().includes(search)) return false
      return true
    })
    .sort((a, b) =>
      sort === 'week' ? a.week - b.week || a.q.id.localeCompare(b.q.id) : sort === 'date-asc' ? a.savedAt - b.savedAt : b.savedAt - a.savedAt,
    )

  const weeks = [...new Set(savedQs.map((x) => x.week))].sort((a, b) => a - b)
  const topics = [...new Set(savedQs.map((x) => x.q.topic))]
  const select = 'min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900'

  const trainSaved = () =>
    start({
      mode: 'practice',
      source: { kind: 'saved' },
      label: `Uložené otázky (${list.length})`,
      questions: EVERY_QUESTION,
      filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
      ids: new Set(list.map((x) => x.q.id)),
    })

  return (
    <div className="space-y-5">
      {dialog}
      <PageHeader
        title="Uložené otázky"
        actions={
          savedQs.length > 0 && (
            <Button variant="primary" onClick={trainSaved} disabled={list.length === 0}>
              <PlayCircle aria-hidden className="h-5 w-5" /> Trénovať uložené ({list.length})
            </Button>
          )
        }
      >
        {savedQs.length} uložených naprieč týždňami. Uloženie nezávisí od správnosti; odstránenie nemaže výsledky.
      </PageHeader>

      {savedQs.length === 0 ? (
        <EmptyState icon={<BookmarkX className="h-10 w-10" />} title="Zatiaľ nemáš uložené otázky">
          Pri každej otázke je tlačidlo so záložkou. Ulož si problémové otázky a vráť sa k nim tu – aj po zatvorení prehliadača.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <label className="relative min-w-0 flex-1 basis-56">
              <span className="sr-only">Hľadať v uložených</span>
              <Search aria-hidden className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={f.getOne('q') ?? ''}
                onChange={(e) => f.set('q', e.target.value)}
                placeholder="Hľadať text otázky…"
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label>
              <span className="sr-only">Týždeň</span>
              <select className={select} value={week ?? ''} onChange={(e) => f.set('week', e.target.value || null)}>
                <option value="">Všetky týždne</option>
                {weeks.map((w) => (
                  <option key={w} value={w}>
                    Week {w}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Téma</span>
              <select className={select} value={topic ?? ''} onChange={(e) => f.set('topic', e.target.value || null)}>
                <option value="">Všetky témy</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {topicLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Typ</span>
              <select className={select} value={type ?? ''} onChange={(e) => f.set('type', e.target.value || null)}>
                <option value="">Všetky typy</option>
                {ALL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Obtiažnosť</span>
              <select className={select} value={difficulty ?? ''} onChange={(e) => f.set('difficulty', e.target.value || null)}>
                <option value="">Každá obtiažnosť</option>
                {ALL_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Zoradenie</span>
              <select className={select} value={sort} onChange={(e) => f.set('sort', e.target.value === 'date' ? null : e.target.value)}>
                <option value="date">Najnovšie uložené</option>
                <option value="date-asc">Najstaršie uložené</option>
                <option value="week">Podľa týždňa</option>
              </select>
            </label>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
            Zobrazené: {list.length} z {savedQs.length}
            {f.active && (
              <button type="button" onClick={f.reset} className="ml-2 min-h-11 font-medium text-indigo-700 underline dark:text-indigo-300">
                Zrušiť filtre
              </button>
            )}
          </p>
          {list.length === 0 ? (
            <EmptyState title="Filtru nezodpovedá žiadna uložená otázka">
              <Button onClick={f.reset}>Zrušiť filtre</Button>
            </EmptyState>
          ) : (
            <ul className="anim-stagger space-y-3">
              {list.map(({ q, savedAt, week: w }) => (
                <QuestionListItem
                  key={q.id}
                  question={q}
                  weekNumber={w}
                  last={last.get(q.id)}
                  from={location.pathname + location.search}
                  extra={<span>· uložené {dateFmt.format(savedAt)}</span>}
                  actions={
                    <Button variant="ghost" onClick={() => dispatch({ type: 'removeSaved', questionId: q.id })}>
                      <BookmarkX aria-hidden className="h-4 w-4" /> Odstrániť z uložených
                    </Button>
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
