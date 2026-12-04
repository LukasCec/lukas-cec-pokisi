import type { ChoiceOption } from '../../types/question'
import type { PartStatus } from '../../types/attempt'
import { StatusIcon } from '../ui/StatusBadge'

interface Props {
  blankId: string
  index: number // 1-based order of the blank in the code
  lineNumber: number
  options: ChoiceOption[] // already in display order
  value: string | undefined
  onChange: (optionId: string) => void
  locked: boolean
  /** Only set after evaluation. */
  status?: PartStatus
}

const STATUS_SR: Record<PartStatus, string> = {
  correct: 'správne',
  incorrect: 'nesprávne',
  unanswered: 'nevyplnené',
  invalid: 'neplatné',
}

/** A real <select> rendered exactly at the placeholder position inside a code line. */
export function InlineCodeSelect({ blankId, index, lineNumber, options, value, onChange, locked, status }: Props) {
  const empty = !value
  const border =
    status === 'correct'
      ? 'border-green-500 bg-green-50 dark:border-green-500 dark:bg-green-950'
      : status === 'incorrect'
        ? 'border-red-500 bg-red-50 dark:border-red-500 dark:bg-red-950'
        : status === 'unanswered'
          ? 'border-dashed border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800'
          : empty
            ? 'border-dashed border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950 dark:text-indigo-100'
            : 'border-indigo-500 bg-white dark:border-indigo-400 dark:bg-slate-900'
  return (
    <span className="mx-0.5 inline-flex max-w-full items-center gap-1 whitespace-nowrap align-middle [text-indent:0]" data-blank={blankId}>
      <select
        aria-label={`Medzera ${index} (${blankId}), riadok ${lineNumber}`}
        value={value ?? ''}
        disabled={locked}
        onChange={(e) => onChange(e.target.value)}
        className={`code-select cursor-pointer rounded border-2 px-1 py-0 text-[inherit] text-slate-900 disabled:cursor-default disabled:opacity-100 pointer-coarse:py-1.5 dark:text-slate-100 ${border}`}
      >
        <option value="">Vyber…</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.text}
          </option>
        ))}
      </select>
      {status && (
        <>
          <StatusIcon status={status} />
          <span className="sr-only">Medzera {index}: {STATUS_SR[status]}</span>
        </>
      )}
    </span>
  )
}
