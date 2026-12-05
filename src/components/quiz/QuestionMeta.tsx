import type { ReactNode } from 'react'
import { DIFFICULTY_LABELS, TYPE_LABELS, topicLabel } from '../../data/labels'
import { getQuestionCategory } from '../../data/registry'
import type { Question } from '../../types/question'
import { Chip } from '../ui/Panel'
import { BookmarkButton } from './BookmarkButton'

interface Props {
  question: Question
  weekLabel?: string
  position?: { index: number; total: number }
  right?: ReactNode
}

/** Header: Week, topic, difficulty, type, progress x / n + percent, bookmark. Never shows source/origin (that is a hint). */
export function QuestionMeta({ question, weekLabel, position, right }: Props) {
  const pct = position ? Math.round(((position.index + 1) / position.total) * 100) : null
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-2">
        {position && (
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Otázka {position.index + 1} / {position.total}
            <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">({pct} %)</span>
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {weekLabel && <Chip>{weekLabel}</Chip>}
          {getQuestionCategory(question.id) === 'general_knowledge' && <Chip>General Knowledge</Chip>}
          {getQuestionCategory(question.id) === 'additional' && <Chip>Ďalšie testy</Chip>}
          <Chip>{topicLabel(question.topic)}</Chip>
          <Chip>{DIFFICULTY_LABELS[question.difficulty]}</Chip>
          <Chip>{TYPE_LABELS[question.type]}</Chip>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        <BookmarkButton questionId={question.id} />
      </div>
    </div>
  )
}
