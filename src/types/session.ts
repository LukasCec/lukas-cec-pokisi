import type { Answer, ScoringMode } from './attempt'
import type { Difficulty, Origin, QuestionType } from './question'

export type Theme = 'light' | 'dark' | 'system'

export interface Settings {
  theme: Theme
  shuffleQuestions: boolean
  shuffleOptions: boolean
  scoringMode: ScoringMode
  wrapCode: boolean
  testSize: number
  timerEnabled: boolean
  timerMinutes: number
}

export interface SessionFilters {
  topics: string[]
  types: QuestionType[]
  difficulties: Difficulty[]
  origins: Origin[]
  /** Extra restriction used for the week page toggles. */
  only: 'all' | 'saved' | 'wrong' | 'unanswered'
}

/**
 * Where a session came from. `pool` = practice pool of the week (general | exam | all);
 * missing in sessions saved before categories existed (those used the Exam Practice bank).
 */
/** Scope of a Ďalšie testy session: one week ("2", "3") or the mixed test of all weeks. */
export type AdditionalScope = string

export type SessionSource =
  | { kind: 'week'; weekId: string; pool?: 'general' | 'exam' | 'all' }
  | { kind: 'additional'; scope: AdditionalScope }
  | { kind: 'saved' }
  | { kind: 'review' }

export interface ActiveSession {
  id: string
  mode: 'practice' | 'test'
  source: SessionSource
  label: string
  filters: SessionFilters
  order: string[]
  /** questionId → option IDs in display order (choice questions). */
  optionOrder: Record<string, string[]>
  /** questionId → blankId → option IDs in display order. */
  blankOptionOrder: Record<string, Record<string, string[]>>
  currentIndex: number
  drafts: Record<string, Answer>
  /** practice: questionId → attemptId of the evaluated (locked) try. */
  evaluated: Record<string, string>
  /** practice: number of "Skúsiť znova" per question (used for attempt ids / option reshuffle). */
  tries: Record<string, number>
  flags: string[]
  seed: number
  shuffle: boolean
  scoringMode: ScoringMode
  startedAt: number
  /** test: absolute deadline timestamp (ms) or null = no timer. */
  deadline: number | null
  submittedAt: number | null
  forcedRepeats: number
}

export const EMPTY_FILTERS: SessionFilters = { topics: [], types: [], difficulties: [], origins: [], only: 'all' }
