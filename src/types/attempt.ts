export type ScoringMode = 'strict' | 'partial'

export type Answer =
  | { kind: 'choice'; selected: string[] }
  | { kind: 'fill'; values: Record<string, string> }
  | { kind: 'short'; values: Record<string, string> }

export type ResultStatus = 'correct' | 'partial' | 'incorrect' | 'unanswered'

export type PartStatus = 'correct' | 'incorrect' | 'unanswered' | 'invalid'

export interface ChoiceDetail {
  kind: 'choice'
  /** optionId → whether it should have been selected / was selected */
  options: { id: string; shouldSelect: boolean; selected: boolean }[]
  truePositives: number
  falsePositives: number
  correctCount: number
}

export interface PartsDetail {
  kind: 'parts'
  parts: { id: string; status: PartStatus; message?: string }[]
}

export interface QuestionResult {
  score: number // 0..1
  fullyCorrect: boolean
  status: ResultStatus
  correctParts: number
  totalParts: number
  detail: ChoiceDetail | PartsDetail
  scoringMode: ScoringMode
  /** Optional context (added with Ďalšie testy): source bank and chosen scope (week id or "mixed"). */
  bank?: 'additional'
  scope?: string
}

/** Persisted, submitted result of one attempt at one question. */
export interface AttemptRecord {
  attemptId: string
  questionId: string
  sessionId: string
  mode: 'practice' | 'test' | 'single'
  answer: Answer
  score: number
  fullyCorrect: boolean
  status: ResultStatus
  answeredAt: number
  scoringMode: ScoringMode
  /** Optional context (added with Ďalšie testy): source bank and chosen scope (week id or "mixed"). */
  bank?: 'additional'
  scope?: string
}
