import { ArrowLeft, ChevronLeft, ChevronRight, ListFilter, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { QuestionCard } from '../components/quiz/QuestionCard'
import { QuestionMeta } from '../components/quiz/QuestionMeta'
import { QuestionNavigator } from '../components/quiz/QuestionNavigator'
import { Button, buttonClass } from '../components/ui/Button'
import { Panel } from '../components/ui/Panel'
import { StatusBadge } from '../components/ui/StatusBadge'
import { getQuestion, getQuestionWeek, getWeek } from '../data/registry'
import { formatDuration } from '../hooks/useNow'
import { useStartSession } from '../hooks/useStartSession'
import { scoreQuestion, summarize } from '../lib/scoring'
import { sourceReturnPath } from '../lib/session'
import type { ActiveSession } from '../types/session'
import type { Question } from '../types/question'

export function TestSummary({ session }: { session: ActiveSession }) {
  const { state } = useStore()
  const { start, dialog } = useStartSession()
  const questions = useMemo(() => session.order.map((id) => getQuestion(id)).filter((q): q is Question => !!q), [session.order])
  const results = useMemo(
    () => questions.map((q) => scoreQuestion(q, session.drafts[q.id], session.scoringMode)),
    [questions, session.drafts, session.scoringMode],
  )
  const report = summarize(results)
  const [onlyMistakes, setOnlyMistakes] = useState(false)
  const [current, setCurrent] = useState<number | null>(null)
  const visible = questions.map((q, i) => ({ q, i, r: results[i] })).filter((x) => !onlyMistakes || !x.r.fullyCorrect)
  const duration = session.submittedAt !== null ? session.submittedAt - session.startedAt : 0
  const week = session.source.kind === 'week' ? getWeek(session.source.weekId) : undefined

  const retryMistakes = () => {
    const ids = new Set(questions.filter((_, i) => !results[i].fullyCorrect).map((q) => q.id))
    if (ids.size === 0) return
    start({
      mode: 'practice',
      // Ďalšie testy keep their own source, so the session returns to (and is tagged with) that bank.
      source: session.source.kind === 'additional' ? session.source : { kind: 'review' },
      label: session.source.kind === 'additional' ? 'Ďalšie testy – chyby zo simulácie' : 'Chyby zo simulácie',
      questions,
      filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
      ids,
    })
  }

  if (current !== null) {
    const q = questions[current]
    const w = getQuestionWeek(q.id)
    return (
      <div className="space-y-4">
        <Button variant="ghost" className="-ml-3" onClick={() => setCurrent(null)}>
          <ArrowLeft aria-hidden className="h-4 w-4" /> Späť na súhrn
        </Button>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
          <Panel key={q.id} className="anim-fade min-w-0 space-y-5">
            <QuestionMeta question={q} weekLabel={w ? `Week ${w.week}` : undefined} position={{ index: current, total: questions.length }} />
            <QuestionCard
              question={q}
              answer={session.drafts[q.id]}
              onChange={() => undefined}
              locked
              result={results[current]}
              optionOrder={session.optionOrder[q.id]}
              blankOptionOrder={session.blankOptionOrder[q.id]}
              wrapCode={state.settings.wrapCode}
            />
            <div className="flex justify-between gap-2">
              <Button onClick={() => setCurrent(current - 1)} disabled={current === 0}>
                <ChevronLeft aria-hidden className="h-5 w-5" /> Predchádzajúca
              </Button>
              <Button onClick={() => setCurrent(current + 1)} disabled={current === questions.length - 1}>
                Ďalšia <ChevronRight aria-hidden className="h-5 w-5" />
              </Button>
            </div>
          </Panel>
          <aside className="hidden lg:block">
            <Panel className="sticky top-6 !p-3">
              <QuestionNavigator
                items={questions.map((x, i) => ({ id: x.id, answered: results[i].status !== 'unanswered', flagged: false, status: results[i].status }))}
                current={current}
                onSelect={setCurrent}
              />
            </Panel>
          </aside>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {dialog}
      <div>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Výsledok simulácie</p>
        <h1 className="text-2xl font-semibold tracking-tight">{session.label}</h1>
      </div>
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Body</p>
            <p className="text-3xl font-semibold tabular-nums">
              {report.points.toFixed(2).replace('.', ',')} <span className="text-lg text-slate-500">/ {report.max}</span>
            </p>
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Percentá</p>
            <p className="text-3xl font-semibold tabular-nums">{report.percent.toFixed(1).replace('.', ',')} %</p>
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Čas</p>
            <p className="text-xl font-semibold tabular-nums">{formatDuration(duration)}</p>
          </div>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm">
          <li><StatusBadge status="correct" label={`Úplne správne: ${report.correct}`} /></li>
          <li><StatusBadge status="partial" label={`Čiastočne: ${report.partial}`} /></li>
          <li><StatusBadge status="incorrect" label={`Nesprávne: ${report.incorrect}`} /></li>
          <li><StatusBadge status="unanswered" label={`Nezodpovedané: ${report.unanswered}`} /></li>
        </ul>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Tréningové bodovanie ({session.scoringMode === 'strict' ? 'prísne – viac odpovedí iba exact match' : 'čiastkové'}), každá otázka max. 1 bod. Nie je to potvrdené oficiálne bodovanie.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={retryMistakes} disabled={report.correct === report.max}>
            <RefreshCw aria-hidden className="h-4 w-4" /> Trénovať chyby z testu
          </Button>
          {week && (
            <Link to={sourceReturnPath(session.source)} className={buttonClass('secondary')}>
              Nová simulácia / filtre
            </Link>
          )}
          <Link to="/" className={buttonClass('ghost')}>
            Prehľad
          </Link>
        </div>
      </Panel>

      <section aria-labelledby="review-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="review-h" className="text-lg font-semibold">
            Prehľad otázok
          </h2>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={onlyMistakes} onChange={(e) => setOnlyMistakes(e.target.checked)} />
            <ListFilter aria-hidden className="h-4 w-4" /> Iba chyby a nezodpovedané
          </label>
        </div>
        <ol className="anim-stagger space-y-2">
          {visible.map(({ q, i, r }) => (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-800"
              >
                <span className="w-7 shrink-0 pt-0.5 text-sm font-semibold text-slate-500 tabular-nums">{i + 1}.</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm">{q.prompt}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <StatusBadge status={r.status} />
                    <span className="tabular-nums">{Math.round(r.score * 100)} %</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {visible.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Žiadne chyby – všetky otázky sú úplne správne.</p>}
      </section>
    </div>
  )
}
