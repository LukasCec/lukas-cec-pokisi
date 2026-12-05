import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DIFFICULTY_LABELS, TYPE_LABELS, topicLabel } from '../../data/labels'
import { CATEGORY_LABELS, getQuestionCategory } from '../../data/registry'
import type { AttemptRecord } from '../../types/attempt'
import type { Question } from '../../types/question'
import { buttonClass } from '../ui/Button'
import { Chip } from '../ui/Panel'
import { StatusBadge } from '../ui/StatusBadge'

const dateFmt = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'short', timeStyle: 'short' })

export function QuestionListItem({
  question,
  weekNumber,
  last,
  extra,
  actions,
  from,
}: {
  question: Question
  weekNumber?: number
  last?: AttemptRecord
  extra?: ReactNode
  actions?: ReactNode
  from: string
}) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="line-clamp-3 text-sm font-medium whitespace-pre-wrap">{question.prompt}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {weekNumber !== undefined && <Chip>Week {weekNumber}</Chip>}
        {getQuestionCategory(question.id) === 'additional' && <Chip>{CATEGORY_LABELS.additional}</Chip>}
        <Chip>{topicLabel(question.topic)}</Chip>
        <Chip>{TYPE_LABELS[question.type]}</Chip>
        <Chip>{DIFFICULTY_LABELS[question.difficulty]}</Chip>
        <span className="text-xs text-slate-500 dark:text-slate-400">{question.id}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
        {last ? (
          <>
            <span>Posledný výsledok:</span>
            <StatusBadge status={last.status} label={`${last.fullyCorrect ? 'Správne' : last.score > 0 ? 'Čiastočne' : 'Nesprávne'} · ${Math.round(last.score * 100)} %`} />
            <span>{dateFmt.format(last.answeredAt)}</span>
          </>
        ) : (
          <span>Zatiaľ nezodpovedané</span>
        )}
        {extra}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to={`/question/${question.id}`} state={{ from }} className={buttonClass('secondary')}>
          <ExternalLink aria-hidden className="h-4 w-4" /> Otvoriť otázku
        </Link>
        {actions}
      </div>
    </li>
  )
}
