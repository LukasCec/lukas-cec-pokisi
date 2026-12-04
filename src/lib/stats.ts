// Derived statistics. Pure functions over attempts (never stored separately).
import type { AttemptRecord } from '../types/attempt'

export type LastAttemptMap = Map<string, AttemptRecord>

export function lastAttempts(attempts: readonly AttemptRecord[]): LastAttemptMap {
  const m: LastAttemptMap = new Map()
  for (const a of attempts) {
    const prev = m.get(a.questionId)
    if (!prev || a.answeredAt >= prev.answeredAt) m.set(a.questionId, a)
  }
  return m
}

export interface ProgressStats {
  total: number
  answered: number
  mastered: number
  /** Average score (0–100) of the most recent answers, or null if none. */
  recentSuccess: number | null
  recentCount: number
}

export const RECENT_WINDOW = 20

export function progressStats(
  questionIds: readonly string[],
  attempts: readonly AttemptRecord[],
  last: LastAttemptMap = lastAttempts(attempts),
): ProgressStats {
  const ids = new Set(questionIds)
  let answered = 0
  let mastered = 0
  for (const id of ids) {
    const a = last.get(id)
    if (!a) continue
    answered++
    if (a.fullyCorrect) mastered++
  }
  const relevant = attempts
    .filter((a) => ids.has(a.questionId))
    .sort((a, b) => b.answeredAt - a.answeredAt)
    .slice(0, RECENT_WINDOW)
  const recentSuccess = relevant.length
    ? (relevant.reduce((s, a) => s + a.score, 0) / relevant.length) * 100
    : null
  return { total: ids.size, answered, mastered, recentSuccess, recentCount: relevant.length }
}

/** Questions whose LAST answer was wrong or partial (review queue). */
export function reviewIds(last: LastAttemptMap): string[] {
  return [...last.values()].filter((a) => !a.fullyCorrect).map((a) => a.questionId)
}

export function formatPercent(v: number | null, digits = 0): string {
  if (v === null) return '–'
  return `${v.toFixed(digits).replace('.', ',')} %`
}
