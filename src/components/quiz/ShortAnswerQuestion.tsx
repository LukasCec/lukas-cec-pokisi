import { useId } from 'react'
import type { PartsDetail } from '../../types/attempt'
import type { ShortAnswerQuestion as ShortQ, ShortField } from '../../types/question'
import { parseInteger, parseNumber, parseShape } from '../../lib/normalizeAnswer'
import { StatusIcon } from '../ui/StatusBadge'

const HINT: Record<ShortField['kind'], string> = {
  integer: 'Celé číslo',
  number: 'Číslo (bodka alebo čiarka)',
  shape: 'Tvar, napr. (83, 10) alebo (83,)',
}

function liveProblem(f: ShortField, raw: string): string | null {
  const p = f.kind === 'shape' ? parseShape(raw) : f.kind === 'integer' ? parseInteger(raw) : parseNumber(raw)
  return p.status === 'invalid' ? p.reason : null
}

interface Props {
  question: ShortQ
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
  locked: boolean
  detail?: PartsDetail
}

export function ShortAnswerQuestion({ question, values, onChange, locked, detail }: Props) {
  const base = useId()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {question.fields.map((f) => {
        const id = `${base}-${f.id}`
        const raw = values[f.id] ?? ''
        const problem = raw.trim() ? liveProblem(f, raw) : null
        const part = detail?.parts.find((p) => p.id === f.id)
        return (
          <div key={f.id} className="min-w-0">
            <label htmlFor={id} className="mb-1 block font-mono text-sm font-medium break-words text-slate-800 dark:text-slate-200">
              {f.label}
            </label>
            <div className="flex items-center gap-2">
              <input
                id={id}
                type="text"
                inputMode={f.kind === 'shape' ? 'text' : 'decimal'}
                autoComplete="off"
                spellCheck={false}
                value={raw}
                disabled={locked}
                aria-invalid={problem ? true : undefined}
                aria-describedby={`${id}-hint`}
                onChange={(e) => onChange({ ...values, [f.id]: e.target.value })}
                className={`min-h-11 w-full min-w-0 rounded-lg border bg-white px-3 font-mono text-sm text-slate-900 disabled:opacity-100 dark:bg-slate-900 dark:text-slate-100 ${
                  part?.status === 'correct'
                    ? 'border-green-500'
                    : part
                      ? 'border-red-500'
                      : problem
                        ? 'border-amber-500'
                        : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {part && (
                <span className="flex items-center">
                  <StatusIcon status={part.status} className="h-5 w-5" />
                </span>
              )}
            </div>
            <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {problem ? <span className="text-amber-700 dark:text-amber-300">{problem}</span> : HINT[f.kind]}
            </p>
          </div>
        )
      })}
    </div>
  )
}
