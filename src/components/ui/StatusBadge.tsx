import { CheckCircle2, CircleDashed, CircleMinus, XCircle } from 'lucide-react'
import type { PartStatus, ResultStatus } from '../../types/attempt'

export const STATUS_TEXT: Record<ResultStatus, string> = {
  correct: 'Správne',
  partial: 'Čiastočne správne',
  incorrect: 'Nesprávne',
  unanswered: 'Nezodpovedané',
}

export const STATUS_CLASS: Record<ResultStatus, string> = {
  correct: 'border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950/60 dark:text-green-200',
  partial: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200',
  incorrect: 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200',
  unanswered: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
}

export function StatusIcon({ status, className = 'h-4 w-4' }: { status: ResultStatus | PartStatus; className?: string }) {
  if (status === 'correct') return <CheckCircle2 aria-hidden className={`${className} shrink-0 text-green-600 dark:text-green-400`} />
  if (status === 'partial') return <CircleMinus aria-hidden className={`${className} shrink-0 text-amber-600 dark:text-amber-400`} />
  if (status === 'incorrect' || status === 'invalid')
    return <XCircle aria-hidden className={`${className} shrink-0 text-red-600 dark:text-red-400`} />
  return <CircleDashed aria-hidden className={`${className} shrink-0 text-slate-500 dark:text-slate-400`} />
}

export function StatusBadge({ status, label }: { status: ResultStatus; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS_CLASS[status]}`}>
      <StatusIcon status={status} className="h-3.5 w-3.5" />
      {label ?? STATUS_TEXT[status]}
    </span>
  )
}
