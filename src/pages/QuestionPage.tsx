import { ArrowLeft, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { QuestionCard } from '../components/quiz/QuestionCard'
import { QuestionMeta } from '../components/quiz/QuestionMeta'
import { Button, buttonClass } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState, Panel } from '../components/ui/Panel'
import { getQuestion, getQuestionWeek } from '../data/registry'
import { useLastAttempts } from '../hooks/useStudy'
import { optionOrdersFor } from '../lib/session'
import { randomId, randomSeed } from '../lib/rng'
import { answerProgress, emptyAnswer, scoreQuestion } from '../lib/scoring'
import type { Answer, QuestionResult } from '../types/attempt'
import type { Question } from '../types/question'

/** Standalone question by stable ID (e.g. /question/w01-001), opened from Saved/Review. */
export function QuestionPage() {
  const { id = '' } = useParams()
  const question = getQuestion(id)
  if (!question) {
    return (
      <EmptyState title="Otázka neexistuje">
        Otázka s ID <code>{id}</code> v aktuálnej banke nie je (mohla byť odstránená).{' '}
        <Link to="/saved" className="text-indigo-700 underline dark:text-indigo-300">
          Uložené otázky
        </Link>
      </EmptyState>
    )
  }
  return <SingleQuestion key={question.id} question={question} />
}

function SingleQuestion({ question }: { question: Question }) {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const last = useLastAttempts().get(question.id)
  const [attempt, setAttempt] = useState(() => ({ id: randomId('single'), seed: randomSeed() }))
  const [answer, setAnswer] = useState<Answer | undefined>(undefined)
  const [result, setResult] = useState<QuestionResult | null>(null)
  const [confirm, setConfirm] = useState(false)
  const orders = useMemo(() => optionOrdersFor(question, attempt.seed, state.settings.shuffleOptions), [question, attempt.seed, state.settings.shuffleOptions])
  const week = getQuestionWeek(question.id)
  const mode = state.settings.scoringMode

  const evaluate = () => {
    setConfirm(false)
    if (result) return // evaluated once per attempt
    const a = answer ?? emptyAnswer(question)
    const r = scoreQuestion(question, a, mode)
    setResult(r)
    dispatch({
      type: 'addAttempts',
      records: [
        {
          attemptId: attempt.id,
          questionId: question.id,
          sessionId: attempt.id,
          mode: 'single',
          answer: a,
          score: r.score,
          fullyCorrect: r.fullyCorrect,
          status: r.status,
          answeredAt: Date.now(),
          scoringMode: mode,
        },
      ],
    })
  }
  const progress = answerProgress(question, answer)

  return (
    <div className="space-y-4">
      <Button variant="ghost" className="-ml-3" onClick={() => (from ? navigate(-1) : navigate('/saved'))}>
        <ArrowLeft aria-hidden className="h-4 w-4" /> {from ? 'Späť' : 'Uložené otázky'}
      </Button>
      <Panel className="space-y-5">
        <QuestionMeta question={question} weekLabel={week ? `Week ${week.week}` : undefined} />
        {last && !result && (
          <p className="text-xs text-slate-500 dark:text-slate-400">Toto je nový pokus – predchádzajúce odpovede sa tu nezobrazujú.</p>
        )}
        <QuestionCard
          key={attempt.id}
          question={question}
          answer={answer}
          onChange={(a) => !result && setAnswer(a)}
          locked={!!result}
          result={result}
          optionOrder={orders.optionOrder}
          blankOptionOrder={orders.blankOptionOrder}
          wrapCode={state.settings.wrapCode}
        />
        <div className="flex flex-wrap gap-2">
          {!result ? (
            <Button variant="primary" onClick={() => (progress.filled < progress.total ? setConfirm(true) : evaluate())}>
              Vyhodnotiť
            </Button>
          ) : (
            <Button
              onClick={() => {
                setAttempt({ id: randomId('single'), seed: randomSeed() })
                setAnswer(undefined)
                setResult(null)
              }}
            >
              <RotateCcw aria-hidden className="h-4 w-4" /> Skúsiť znova
            </Button>
          )}
          {week && (
            <Link to={`/week/${week.id}`} className={buttonClass('ghost')}>
              Week {week.week}
            </Link>
          )}
        </div>
      </Panel>
      <ConfirmDialog
        open={confirm}
        title={progress.filled === 0 ? 'Bez odpovede' : 'Odpoveď nie je kompletná'}
        confirmLabel="Vyhodnotiť aj tak"
        onConfirm={evaluate}
        onCancel={() => setConfirm(false)}
      >
        {progress.filled === 0
          ? 'Zatiaľ si nič nevyplnil. Vyhodnotenie zaznamená 0 bodov a zobrazí riešenie.'
          : `Vyplnené ${progress.filled} z ${progress.total} častí. Nevyplnené časti sa rátajú ako nesprávne.`}
      </ConfirmDialog>
    </div>
  )
}
