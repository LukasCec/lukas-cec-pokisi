import { AlertTriangle, Info } from 'lucide-react'
import { Fragment } from 'react'
import type { Answer, QuestionResult, ResultStatus } from '../../types/attempt'
import type { Question } from '../../types/question'
import { isChoiceQuestion, isSingleAnswer } from '../../types/question'
import { STATUS_CLASS, STATUS_TEXT, StatusIcon } from '../ui/StatusBadge'
import { ChartView } from './ChartView'
import { ChoiceQuestion } from './ChoiceQuestion'
import { CodeFillQuestion } from './CodeFillQuestion'
import { CodeLines } from './CodeLines'
import { DataTable } from './DataTable'
import { ExplanationAccordion } from './ExplanationAccordion'
import { ShortAnswerQuestion } from './ShortAnswerQuestion'

export interface QuestionCardProps {
  question: Question
  answer: Answer | undefined
  onChange: (a: Answer) => void
  locked: boolean
  /** Present only once the solution may be revealed. */
  result: QuestionResult | null
  optionOrder?: string[]
  blankOptionOrder?: Record<string, string[]>
  wrapCode: boolean
}

const NEGATION = /(NEPRAVDIVÉ|NEPRAVDIVÝCH|NEPRAVDIVÚ|NEPRAVDIVÝ|NESPRÁVNE)/

function Prompt({ text, negated }: { text: string; negated: boolean }) {
  if (!negated) return <>{text}</>
  return (
    <>
      {text.split(NEGATION).map((part, i) =>
        NEGATION.test(part) ? (
          <strong key={i} className="font-bold text-indigo-800 underline decoration-indigo-500 decoration-2 underline-offset-2 dark:text-indigo-300">
            {part}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

function Instruction({ question }: { question: Question }) {
  if (!isChoiceQuestion(question)) return null
  if (question.instruction === 'select_false') {
    return (
      <p className="flex items-start gap-2 rounded-lg border border-2 border-indigo-400 bg-indigo-50 px-3 py-2 text-sm text-indigo-950 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-100">
        <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Pokyn: označ <strong>NEPRAVDIVÉ</strong> tvrdenia (jedna alebo viac možností).
        </span>
      </p>
    )
  }
  return (
    <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
      <Info aria-hidden className="h-4 w-4 shrink-0" />
      {question.type === 'true_false'
        ? 'Rozhodni, či je tvrdenie pravdivé.'
        : isSingleAnswer(question)
          ? 'Vyber jednu možnosť.'
          : 'Vyber jednu alebo viac možností.'}
    </p>
  )
}

export function ResultBanner({ result }: { result: QuestionResult }) {
  const pct = Math.round(result.score * 100)
  const d = result.detail
  const somethingRight = d.kind === 'choice' ? d.truePositives > 0 : result.correctParts > 0
  const shown: ResultStatus = result.fullyCorrect
    ? 'correct'
    : result.status === 'unanswered'
      ? 'unanswered'
      : somethingRight
        ? 'partial'
        : 'incorrect'
  const title = shown === 'partial' && result.score === 0 ? 'Nie úplne správne' : STATUS_TEXT[shown]
  let extra = ''
  if (d.kind === 'parts') extra = ` – ${result.correctParts}/${result.totalParts} (${pct} %)`
  else if (d.correctCount > 1 || d.falsePositives > 1 || (d.falsePositives > 0 && d.truePositives > 0))
    extra = ` – správne označené ${d.truePositives} z ${d.correctCount}${d.falsePositives ? `, nesprávne označené ${d.falsePositives}` : ''} · skóre ${pct} %`
  return (
    <div role='status' className={`anim-reveal flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${STATUS_CLASS[shown]}`}>
      <StatusIcon status={shown} className="mt-0.5 h-5 w-5" />
      <span>
        <strong>{title}</strong>
        {extra}
        {d.kind === 'choice' && shown === 'partial' && result.score === 0 && (
          <span className="block text-xs font-normal">Prísne bodovanie: 0 bodov, kým nie je výber úplne správny (čiastkové bodovanie zapneš v Nastaveniach).</span>
        )}
      </span>
    </div>
  )
}

export function QuestionCard({ question, answer, onChange, locked, result, optionOrder, blankOptionOrder, wrapCode }: QuestionCardProps) {
  const negated = isChoiceQuestion(question) && question.instruction === 'select_false'
  const showCode = question.type !== 'code_fill' && 'code' in question && !!question.code
  return (
    <div className="space-y-4">
      <p className="text-base leading-relaxed font-medium whitespace-pre-wrap sm:text-[17px]">
        <Prompt text={question.prompt} negated={negated} />
      </p>
      <Instruction question={question} />
      {question.table && <DataTable table={question.table} caption="Vstupné dáta" />}
      {showCode && <CodeLines code={question.code!} wrap={wrapCode} />}
      {question.type === 'graph_multi' && <ChartView chart={question.chart} />}

      {isChoiceQuestion(question) && (
        <ChoiceQuestion
          question={question}
          selected={answer?.kind === 'choice' ? answer.selected : []}
          onChange={(selected) => onChange({ kind: 'choice', selected })}
          locked={locked}
          optionOrder={optionOrder}
          detail={result?.detail.kind === 'choice' ? result.detail : undefined}
        />
      )}
      {question.type === 'code_fill' && (
        <CodeFillQuestion
          question={question}
          values={answer?.kind === 'fill' ? answer.values : {}}
          onChange={(values) => onChange({ kind: 'fill', values })}
          locked={locked}
          blankOptionOrder={blankOptionOrder}
          detail={result?.detail.kind === 'parts' ? result.detail : undefined}
          wrap={wrapCode}
        />
      )}
      {question.type === 'short_answer' && (
        <ShortAnswerQuestion
          question={question}
          values={answer?.kind === 'short' ? answer.values : {}}
          onChange={(values) => onChange({ kind: 'short', values })}
          locked={locked}
          detail={result?.detail.kind === 'parts' ? result.detail : undefined}
        />
      )}

      {result && (
        <>
          <ResultBanner result={result} />
          <ExplanationAccordion question={question} answer={answer} result={result} optionOrder={optionOrder} wrap={wrapCode} />
        </>
      )}
    </div>
  )
}
