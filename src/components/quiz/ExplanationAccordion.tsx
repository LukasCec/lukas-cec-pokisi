import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import type { Answer, QuestionResult } from '../../types/attempt'
import type { Question } from '../../types/question'
import { isChoiceQuestion } from '../../types/question'
import { ORIGIN_LABELS } from '../../data/labels'
import { correctCode } from '../../lib/scoring'
import { formatShape } from '../../lib/normalizeAnswer'
import { Collapse } from '../ui/Collapse'
import { StatusIcon } from '../ui/StatusBadge'
import { orderOptions } from './ChoiceQuestion'
import { CodeLines, placeholderLines } from './CodeLines'
import { CopyButton } from './CopyButton'

interface Props {
  question: Question
  answer: Answer | undefined
  result: QuestionResult
  optionOrder?: string[]
  wrap: boolean
}

function Mono({ children }: { children: string }) {
  return <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[13px] break-words dark:bg-slate-800">{children}</code>
}

function AnswerList({ items }: { items: string[] }) {
  if (items.length === 1) return <span className="break-words whitespace-pre-wrap">{items[0]}</span>
  return (
    <ul className="list-disc space-y-0.5 pl-5">
      {items.map((t) => (
        <li key={t} className="break-words whitespace-pre-wrap">{t}</li>
      ))}
    </ul>
  )
}

function ChoiceExplanation({ question, result, optionOrder }: Props) {
  if (!isChoiceQuestion(question) || result.detail.kind !== 'choice') return null
  const negated = question.instruction === 'select_false'
  const detail = result.detail
  const options = orderOptions(question.options, optionOrder).map((o) => ({ o, d: detail.options.find((x) => x.id === o.id)! }))
  const correct = options.filter((x) => x.d.shouldSelect)
  const picked = options.filter((x) => x.d.selected)
  return (
    <div className="space-y-3">
      <dl className="grid gap-x-4 gap-y-1 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-[auto_1fr] dark:bg-slate-800/50">
        <dt className="font-semibold text-slate-600 dark:text-slate-400">Tvoja odpoveď:</dt>
        <dd>{picked.length ? <AnswerList items={picked.map((x) => x.o.text)} /> : <em className="text-slate-500">nič neoznačené</em>}</dd>
        <dt className="font-semibold text-green-700 dark:text-green-400">Správna odpoveď:</dt>
        <dd>
          <AnswerList items={correct.map((x) => x.o.text)} />
        </dd>
      </dl>
      {negated && <p className="text-xs text-slate-600 dark:text-slate-400">Pokyn bol označiť nepravdivé tvrdenia – správna odpoveď sú teda tie nepravdivé.</p>}
      <ul className="space-y-2">
        {options.map(({ o, d }) => {
          const wrongPick = d.selected && !d.shouldSelect
          const missed = !d.selected && d.shouldSelect
          return (
            <li
              key={o.id}
              className={`rounded-lg border p-3 ${
                d.shouldSelect ? 'border-green-300 dark:border-green-900' : wrongPick ? 'border-red-300 dark:border-red-900' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {(d.shouldSelect || d.selected) && <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                {d.shouldSelect ? (
                  <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-950 dark:text-green-300">
                    {negated ? 'Správna voľba (nepravdivé tvrdenie)' : 'Správna odpoveď'}
                  </span>
                ) : (
                  wrongPick && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    {negated ? 'Pravdivé tvrdenie – neoznačovať' : 'Nesprávna možnosť'}
                  </span>
                )}
                {d.selected && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                      wrongPick ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                    }`}
                  >
                    Tvoja voľba
                  </span>
                )}
                {missed && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">Neoznačil si</span>
                )}
              </div>}
              <p className="font-medium break-words whitespace-pre-wrap">{o.text}</p>
              {o.explanation && <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{o.explanation}</p>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function FillExplanation({ question, answer, result, wrap }: Props) {
  if (question.type !== 'code_fill' || result.detail.kind !== 'parts') return null
  const values = answer?.kind === 'fill' ? answer.values : {}
  const lines = placeholderLines(question.code)
  const code = correctCode(question)
  const order = [...question.code.matchAll(/\{\{([A-Za-z][\w-]*)\}\}/g)].map((m) => m[1])
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {order.map((id, i) => {
          const b = question.blanks.find((x) => x.id === id)!
          const part = result.detail.kind === 'parts' ? result.detail.parts.find((p) => p.id === id) : undefined
          const chosen = b.options.find((o) => o.id === values[id])
          const correct = b.options.find((o) => o.id === b.correctOptionId)!
          return (
            <li key={id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-start gap-2">
                <StatusIcon status={part?.status ?? 'unanswered'} className="mt-0.5 h-4 w-4" />
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-semibold">
                    Medzera {i + 1} <span className="font-normal text-slate-500">(riadok {lines.get(id)})</span>
                  </p>
                  <p>
                    Tvoja voľba: {chosen ? <Mono>{chosen.text}</Mono> : <em className="text-slate-500">nevyplnené</em>}
                    {chosen && chosen.id !== correct.id && chosen.explanation && (
                      <span className="text-slate-600 dark:text-slate-400"> – {chosen.explanation}</span>
                    )}
                  </p>
                  <p>
                    Správne: <Mono>{correct.text}</Mono>
                    <span className="text-slate-600 dark:text-slate-400"> – {b.explanation || correct.explanation}</span>
                  </p>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">Správne doplnený kód</h4>
          <CopyButton text={code} label="Kopírovať správny kód" />
        </div>
        <CodeLines code={code} wrap={wrap} label="Správne doplnený Python kód" />
      </div>
    </div>
  )
}

function ShortExplanation({ question, answer, result }: Props) {
  if (question.type !== 'short_answer' || result.detail.kind !== 'parts') return null
  const values = answer?.kind === 'short' ? answer.values : {}
  return (
    <ul className="space-y-2">
      {question.fields.map((f) => {
        const part = result.detail.kind === 'parts' ? result.detail.parts.find((p) => p.id === f.id) : undefined
        const expected = f.kind === 'shape' ? formatShape(f.expected) : String(f.expected).replace('.', ',')
        const raw = (values[f.id] ?? '').trim()
        return (
          <li key={f.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-start gap-2">
              <StatusIcon status={part?.status ?? 'unanswered'} className="mt-0.5 h-4 w-4" />
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <p className="font-mono font-semibold break-words">{f.label}</p>
                <p>
                  Tvoja odpoveď: {raw ? <Mono>{raw}</Mono> : <em className="text-slate-500">nevyplnené</em>}
                  {part?.status === 'invalid' && <span className="text-red-700 dark:text-red-300"> – neplatný formát ({part.message})</span>}
                </p>
                <p>
                  Správne: <Mono>{expected}</Mono>
                  {f.kind !== 'shape' && f.tolerance !== undefined && <span className="text-slate-500"> (tolerancia ±{f.tolerance})</span>}
                </p>
                <p className="text-slate-700 dark:text-slate-300">Postup: {f.explanation}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** "Vysvetlenie odpovede" – open by default, collapsible. Opening it never changes stats. */
export function ExplanationAccordion(props: Props) {
  const [open, setOpen] = useState(true)
  const id = useId()
  return (
    <section className="anim-reveal rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left font-semibold"
        >
          Vysvetlenie odpovede
          <ChevronDown aria-hidden className={`h-5 w-5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </button>
      </h3>
      <Collapse open={open} id={id}>
        <div className="space-y-4 border-t border-slate-200 px-4 py-4 dark:border-slate-800">
          <p className="whitespace-pre-wrap">{props.question.explanation}</p>
          <ChoiceExplanation {...props} />
          <FillExplanation {...props} />
          <ShortExplanation {...props} />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pôvod otázky: {ORIGIN_LABELS[props.question.origin]} · ID {props.question.id} · bodovanie:{' '}
            {props.result.scoringMode === 'strict' ? 'prísne (exact match)' : 'čiastkové'} – tréningové, nie oficiálne
          </p>
        </div>
      </Collapse>
    </section>
  )
}
