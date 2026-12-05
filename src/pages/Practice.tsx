import { ChevronLeft, ChevronRight, Flag, ListOrdered, RotateCcw, Send, Timer } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { QuestionCard } from '../components/quiz/QuestionCard'
import { QuestionMeta } from '../components/quiz/QuestionMeta'
import { QuestionNavigator, type NavItem } from '../components/quiz/QuestionNavigator'
import { Button, buttonClass } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Collapse } from '../components/ui/Collapse'
import { EmptyState, Panel } from '../components/ui/Panel'
import { getQuestion, getQuestionWeek, getWeek } from '../data/registry'
import { formatDuration, useNow } from '../hooks/useNow'
import { useStartSession } from '../hooks/useStartSession'
import { optionOrdersFor, sourceReturnPath } from '../lib/session'
import { deriveSeed } from '../lib/rng'
import { answerProgress, emptyAnswer, isAnswerEmpty, scoreQuestion } from '../lib/scoring'
import type { Answer, AttemptRecord } from '../types/attempt'
import type { ActiveSession } from '../types/session'
import type { Question } from '../types/question'
import { TestSummary } from './TestSummary'

/** Ďalšie testy attempts remember their bank and scope (week id or "mixed"). */
function attemptContext(s: ActiveSession): Pick<AttemptRecord, 'bank' | 'scope'> {
  return s.source.kind === 'additional' ? { bank: 'additional', scope: s.source.scope } : {}
}

function routeMatches(s: ActiveSession, routeId: string | undefined): boolean {
  if (s.source.kind === 'week') return s.source.weekId === routeId
  return s.source.kind === routeId
}

export function Practice() {
  const { weekId } = useParams()
  const { state } = useStore()
  const session = state.active
  const { start, dialog } = useStartSession()

  if (!session || !routeMatches(session, weekId)) {
    const week = getWeek(weekId)
    return (
      <div className="space-y-4">
        {dialog}
        <EmptyState title="Žiadny aktívny pokus pre tento výber">
          {session && <p className="mb-3">Aktívny je iný pokus: „{session.label}“.</p>}
          <div className="flex flex-wrap justify-center gap-2">
            {week && week.questions.length > 0 && (
              <Button
                variant="primary"
                onClick={() =>
                  start({
                    mode: 'practice',
                    source: { kind: 'week', weekId: week.id, pool: 'all' },
                    label: `Week ${week.week} · All Questions – tréning`,
                    questions: week.questions,
                    filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
                  })
                }
              >
                Začať tréning Week {week.week}
              </Button>
            )}
            {weekId === 'additional' ? (
              <Link to="/additional-tests" className={buttonClass('primary')}>
                Vybrať Ďalšie testy
              </Link>
            ) : (
              <Link to={week ? `/week/${week.id}` : '/'} className={buttonClass('secondary')}>
                {week ? 'Vybrať kategóriu a filtre' : 'Späť na prehľad'}
              </Link>
            )}
          </div>
        </EmptyState>
      </div>
    )
  }
  if (session.mode === 'test' && session.submittedAt !== null) return <TestSummary session={session} />
  return <SessionRunner key={session.id} session={session} />
}

function SessionRunner({ session }: { session: ActiveSession }) {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const questions = useMemo(() => session.order.map((id) => getQuestion(id)).filter((q): q is Question => !!q), [session.order])
  const index = Math.min(session.currentIndex, questions.length - 1)
  const question = questions[index]
  const isTest = session.mode === 'test'
  const [confirm, setConfirm] = useState<null | 'incomplete' | 'submit'>(null)
  const [navOpen, setNavOpen] = useState(false)
  // Slide direction of the question transition: 1 = next (from right), -1 = previous (from left).
  const [direction, setDirection] = useState<1 | -1 | 0>(0)
  const topRef = useRef<HTMLDivElement>(null)
  const now = useNow(isTest && session.deadline !== null)

  const draft: Answer | undefined = session.drafts[question.id]
  const attemptId = session.evaluated[question.id]
  const evaluated = !isTest && !!attemptId
  const lockedResult = useMemo(
    () => (evaluated ? scoreQuestion(question, draft, session.scoringMode) : null),
    [evaluated, question, draft, session.scoringMode],
  )

  // ---------- test submission (exactly once; reducer ignores repeats) ----------
  const submitTest = () => {
    const ts = Date.now()
    const records: AttemptRecord[] = []
    for (const q of questions) {
      const a = session.drafts[q.id]
      if (isAnswerEmpty(q, a)) continue // unanswered ≠ wrong; not stored in history
      const r = scoreQuestion(q, a, session.scoringMode)
      records.push({
        attemptId: `${session.id}:${q.id}`,
        questionId: q.id,
        sessionId: session.id,
        mode: 'test',
        answer: a!,
        score: r.score,
        fullyCorrect: r.fullyCorrect,
        status: r.status,
        answeredAt: ts,
        scoringMode: session.scoringMode,
        ...attemptContext(session),
      })
    }
    dispatch({ type: 'submitTest', sessionId: session.id, records, now: ts })
  }
  const submitRef = useRef(submitTest)
  useEffect(() => {
    submitRef.current = submitTest
  })
  const timeLeft = session.deadline !== null ? session.deadline - now : null
  const expired = timeLeft !== null && timeLeft <= 0
  useEffect(() => {
    // Side effect: auto-submit when the deadline passes (also right after reload if it already passed).
    if (isTest && expired) submitRef.current()
  }, [isTest, expired])

  // ---------- navigation ----------
  const shownIndex = useRef(index)
  useEffect(() => {
    // Only when the question actually changes (not on mount / StrictMode re-run).
    if (shownIndex.current === index) return
    shownIndex.current = index
    topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    topRef.current?.focus({ preventScroll: true })
  }, [index])
  const goTo = (i: number) => {
    setNavOpen(false)
    if (i !== index) setDirection(i > index ? 1 : -1)
    dispatch({ type: 'goTo', sessionId: session.id, index: i })
  }

  const setDraft = (a: Answer) => dispatch({ type: 'setDraft', sessionId: session.id, questionId: question.id, answer: a })

  const evaluateNow = () => {
    setConfirm(null)
    const a = draft ?? emptyAnswer(question)
    const r = scoreQuestion(question, a, session.scoringMode)
    const tryNo = session.tries[question.id] ?? 0
    dispatch({
      type: 'evaluate',
      sessionId: session.id,
      record: {
        attemptId: `${session.id}:${question.id}:${tryNo}`,
        questionId: question.id,
        sessionId: session.id,
        mode: 'practice',
        answer: a,
        score: r.score,
        fullyCorrect: r.fullyCorrect,
        status: r.status,
        answeredAt: Date.now(),
        scoringMode: session.scoringMode,
        ...attemptContext(session),
      },
    })
  }
  const requestEvaluate = () => {
    const p = answerProgress(question, draft)
    if (p.filled < p.total) setConfirm('incomplete')
    else evaluateNow()
  }
  const retry = () => {
    const tryNo = (session.tries[question.id] ?? 0) + 1
    const o = optionOrdersFor(question, deriveSeed(session.seed, `${question.id}#${tryNo}`), state.settings.shuffleOptions)
    dispatch({ type: 'retry', sessionId: session.id, questionId: question.id, optionOrder: o.optionOrder, blankOptionOrder: o.blankOptionOrder })
  }

  const navItems: NavItem[] = questions.map((q) => {
    const evald = !isTest && !!session.evaluated[q.id]
    return {
      id: q.id,
      answered: !isAnswerEmpty(q, session.drafts[q.id]),
      flagged: session.flags.includes(q.id),
      status: evald ? scoreQuestion(q, session.drafts[q.id], session.scoringMode).status : undefined,
    }
  })
  const unanswered = navItems.filter((n) => !n.answered).length
  const flagged = session.flags.includes(question.id)
  const week = getQuestionWeek(question.id)
  const progress = answerProgress(question, draft)
  const isLast = index === questions.length - 1

  const navigator = <QuestionNavigator items={navItems} current={index} onSelect={goTo} />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            {isTest ? 'Simulácia testu' : 'Tréning'}
          </p>
          <h1 className="truncate text-lg font-semibold">{session.label}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {timeLeft !== null && (
            <span
              role="timer"
              aria-label={`Zostávajúci čas ${formatDuration(timeLeft)}`}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 font-mono text-sm tabular-nums ${
                timeLeft < 60_000 ? 'border-red-400 text-red-700 dark:text-red-300' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              <Timer aria-hidden className="h-4 w-4" /> {formatDuration(timeLeft)}
            </span>
          )}
          {isTest && (
            <Button variant="primary" onClick={() => setConfirm('submit')}>
              <Send aria-hidden className="h-4 w-4" /> Odovzdať test
            </Button>
          )}
        </div>
      </div>
      {session.forcedRepeats > 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pri tomto výbere nebolo možné úplne zabrániť tomu, aby rovnaký typ otázky išiel po sebe ({session.forcedRepeats}×). Žiadna otázka nebola vynechaná.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0 space-y-4">
          <Panel className="scroll-mt-20 overflow-hidden outline-none" ref={topRef} tabIndex={-1} aria-label={`Otázka ${index + 1} z ${questions.length}`}>
            <div key={question.id} className={`space-y-5 ${direction === 1 ? 'anim-next' : direction === -1 ? 'anim-prev' : ''}`}>
            <QuestionMeta
              question={question}
              weekLabel={week ? `Week ${week.week}` : undefined}
              position={{ index, total: questions.length }}
              right={
                isTest ? (
                  <button
                    type="button"
                    aria-pressed={flagged}
                    onClick={() => dispatch({ type: 'toggleFlag', sessionId: session.id, questionId: question.id })}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium ${
                      flagged
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950 dark:text-indigo-200'
                        : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <Flag aria-hidden className="h-4 w-4" />
                    <span className="hidden sm:inline">{flagged ? 'Označené' : 'Na neskôr'}</span>
                    <span className="sr-only sm:hidden">{flagged ? 'Zrušiť označenie na neskôr' : 'Označiť na neskôr'}</span>
                  </button>
                ) : null
              }
            />
            <QuestionCard
              key={`${question.id}:${session.tries[question.id] ?? 0}`}
              question={question}
              answer={draft}
              onChange={setDraft}
              locked={evaluated}
              result={lockedResult}
              optionOrder={session.optionOrder[question.id]}
              blankOptionOrder={session.blankOptionOrder[question.id]}
              wrapCode={state.settings.wrapCode}
            />
            </div>
          </Panel>

          {/* Stable bottom navigation */}
          <div className="sticky bottom-0 z-30 -mx-3 border-t border-slate-200 bg-slate-50/95 px-3 py-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-3 dark:border-slate-800 dark:bg-slate-950/95">
            <div className="flex items-center gap-2">
              <Button onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Predchádzajúca otázka">
                <ChevronLeft aria-hidden className="h-5 w-5" />
                <span className="hidden sm:inline">Predchádzajúca</span>
              </Button>
              <div className="flex flex-1 justify-center">
                {!isTest && !evaluated && (
                  <Button variant="primary" className="w-full max-w-xs" onClick={requestEvaluate}>
                    Vyhodnotiť
                  </Button>
                )}
                {!isTest && evaluated && (
                  <Button className="w-full max-w-xs" onClick={retry}>
                    <RotateCcw aria-hidden className="h-4 w-4" /> Skúsiť znova
                  </Button>
                )}
                {isTest && (
                  <span className="text-sm text-slate-600 tabular-nums dark:text-slate-400">
                    Zodpovedané {questions.length - unanswered}/{questions.length}
                  </span>
                )}
              </div>
              <Button
                variant={evaluated || isTest ? 'primary' : 'secondary'}
                onClick={() =>
                  isLast
                    ? isTest
                      ? setConfirm('submit')
                      : navigate(sourceReturnPath(session.source))
                    : goTo(index + 1)
                }
                aria-label={isLast ? (isTest ? 'Odovzdať test' : 'Dokončiť tréning') : 'Ďalšia otázka'}
              >
                <span className="hidden sm:inline">{isLast ? (isTest ? 'Odovzdať' : 'Dokončiť') : 'Ďalšia'}</span>
                <ChevronRight aria-hidden className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Mobile navigator */}
          <div className="lg:hidden">
            <Button onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen} aria-controls="mobile-nav" className="w-full">
              <ListOrdered aria-hidden className="h-4 w-4" /> {navOpen ? 'Skryť čísla otázok' : 'Zobraziť čísla otázok'}
            </Button>
            <Collapse open={navOpen} id="mobile-nav">
              <Panel className="mt-2">{navigator}</Panel>
            </Collapse>
          </div>
        </div>

        <aside className="hidden lg:block" aria-label="Prehľad otázok">
          <Panel className="sticky top-6 space-y-3 !p-3">
            <p className="text-sm font-semibold">Otázky</p>
            {navigator}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isTest
                ? `Bez odpovede: ${unanswered} · na neskôr: ${session.flags.length}`
                : `Vyhodnotené: ${Object.keys(session.evaluated).length}/${questions.length}`}
            </p>
          </Panel>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm === 'incomplete'}
        title={progress.filled === 0 ? 'Bez odpovede' : 'Odpoveď nie je kompletná'}
        confirmLabel="Vyhodnotiť aj tak"
        onConfirm={evaluateNow}
        onCancel={() => setConfirm(null)}
        extra={isLast ? undefined : { label: 'Preskočiť', onClick: () => (setConfirm(null), goTo(index + 1)) }}
      >
        {progress.filled === 0
          ? 'Zatiaľ si nič nevyplnil. Môžeš otázku preskočiť alebo ju vyhodnotiť s 0 bodmi a pozrieť si riešenie.'
          : `Vyplnené ${progress.filled} z ${progress.total} častí. Nevyplnené časti sa rátajú ako nesprávne.`}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'submit'}
        title="Odovzdať test?"
        confirmLabel="Odovzdať"
        onConfirm={() => {
          setConfirm(null)
          submitTest()
        }}
        onCancel={() => setConfirm(null)}
      >
        {unanswered > 0 ? (
          <>
            Nezodpovedaných otázok: <strong>{unanswered}</strong> z {questions.length}.{' '}
          </>
        ) : (
          'Všetky otázky majú odpoveď. '
        )}
        {session.flags.length > 0 && <>Na neskôr označených: {session.flags.length}. </>}
        Po odovzdaní už odpovede nebude možné meniť.
      </ConfirmDialog>
    </div>
  )
}
