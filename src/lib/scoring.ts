// Training scoring (NOT the official course scoring). Pure functions.
import type { Answer, ChoiceDetail, PartStatus, QuestionResult, ResultStatus, ScoringMode } from '../types/attempt'
import type { ChoiceQuestion, CodeFillQuestion, Question, ShortAnswerQuestion, ShortField } from '../types/question'
import { isChoiceQuestion, isSingleAnswer } from '../types/question'
import { DEFAULT_TOLERANCE, parseInteger, parseNumber, parseShape, shapesEqual } from './normalizeAnswer'

export function emptyAnswer(q: Question): Answer {
  if (q.type === 'code_fill') return { kind: 'fill', values: {} }
  if (q.type === 'short_answer') return { kind: 'short', values: {} }
  return { kind: 'choice', selected: [] }
}

/** How many parts of the answer are filled in (for "incomplete" warnings). */
export function answerProgress(q: Question, a: Answer | undefined): { filled: number; total: number } {
  if (q.type === 'code_fill') {
    const v = a?.kind === 'fill' ? a.values : {}
    return { filled: q.blanks.filter((b) => !!v[b.id]).length, total: q.blanks.length }
  }
  if (q.type === 'short_answer') {
    const v = a?.kind === 'short' ? a.values : {}
    return { filled: q.fields.filter((f) => (v[f.id] ?? '').trim() !== '').length, total: q.fields.length }
  }
  const sel = a?.kind === 'choice' ? a.selected : []
  return { filled: sel.length > 0 ? 1 : 0, total: 1 }
}

export function isAnswerEmpty(q: Question, a: Answer | undefined): boolean {
  return answerProgress(q, a).filled === 0
}

function statusFrom(score: number, full: boolean, empty: boolean): ResultStatus {
  if (empty) return 'unanswered'
  if (full) return 'correct'
  if (score > 0) return 'partial'
  return 'incorrect'
}

export function scoreChoice(q: ChoiceQuestion, selected: readonly string[], mode: ScoringMode): QuestionResult {
  const sel = new Set(selected.filter((id) => q.options.some((o) => o.id === id)))
  const correct = new Set(q.correctOptionIds)
  let tp = 0
  let fp = 0
  for (const id of sel) {
    if (correct.has(id)) tp++
    else fp++
  }
  const wrongCount = q.options.length - correct.size
  const full = tp === correct.size && fp === 0
  let score: number
  if (sel.size === 0) score = 0
  else if (isSingleAnswer(q) || mode === 'strict') score = full ? 1 : 0
  else score = Math.max(0, tp / correct.size - (wrongCount > 0 ? fp / wrongCount : 0))
  const detail: ChoiceDetail = {
    kind: 'choice',
    options: q.options.map((o) => ({ id: o.id, shouldSelect: correct.has(o.id), selected: sel.has(o.id) })),
    truePositives: tp,
    falsePositives: fp,
    correctCount: correct.size,
  }
  return {
    score,
    fullyCorrect: full,
    status: statusFrom(score, full, sel.size === 0),
    correctParts: full ? 1 : 0,
    totalParts: 1,
    detail,
    scoringMode: mode,
  }
}

export function scoreFill(q: CodeFillQuestion, values: Readonly<Record<string, string>>, mode: ScoringMode): QuestionResult {
  const parts = q.blanks.map((b) => {
    const v = values[b.id]
    const status: PartStatus = !v ? 'unanswered' : v === b.correctOptionId ? 'correct' : 'incorrect'
    return { id: b.id, status }
  })
  return partsResult(parts, mode)
}

export function checkField(f: ShortField, raw: string | undefined): { status: PartStatus; message?: string } {
  const input = raw ?? ''
  if (f.kind === 'shape') {
    const p = parseShape(input)
    if (p.status === 'empty') return { status: 'unanswered' }
    if (p.status === 'invalid') return { status: 'invalid', message: p.reason }
    return { status: shapesEqual(p.value, f.expected) ? 'correct' : 'incorrect' }
  }
  const p = f.kind === 'integer' ? parseInteger(input) : parseNumber(input)
  if (p.status === 'empty') return { status: 'unanswered' }
  if (p.status === 'invalid') return { status: 'invalid', message: p.reason }
  const tol = f.tolerance ?? (f.kind === 'number' ? DEFAULT_TOLERANCE : 0)
  return { status: Math.abs(p.value - f.expected) <= tol ? 'correct' : 'incorrect' }
}

export function scoreShort(q: ShortAnswerQuestion, values: Readonly<Record<string, string>>, mode: ScoringMode): QuestionResult {
  const parts = q.fields.map((f) => ({ id: f.id, ...checkField(f, values[f.id]) }))
  return partsResult(parts, mode)
}

function partsResult(parts: { id: string; status: PartStatus; message?: string }[], mode: ScoringMode): QuestionResult {
  const correctParts = parts.filter((p) => p.status === 'correct').length
  const total = parts.length
  const empty = parts.every((p) => p.status === 'unanswered')
  const score = total === 0 ? 0 : correctParts / total
  const full = correctParts === total && total > 0
  return {
    score,
    fullyCorrect: full,
    status: statusFrom(score, full, empty),
    correctParts,
    totalParts: total,
    detail: { kind: 'parts', parts },
    scoringMode: mode,
  }
}

export function scoreQuestion(q: Question, answer: Answer | undefined, mode: ScoringMode): QuestionResult {
  if (isChoiceQuestion(q)) return scoreChoice(q, answer?.kind === 'choice' ? answer.selected : [], mode)
  if (q.type === 'code_fill') return scoreFill(q, answer?.kind === 'fill' ? answer.values : {}, mode)
  return scoreShort(q, answer?.kind === 'short' ? answer.values : {}, mode)
}

/** Full code with every placeholder replaced by the correct option text (built from tokens, no duplicate copy). */
export function buildFilledCode(q: CodeFillQuestion, pick: (blankId: string) => string | undefined): string {
  return q.code.replace(/\{\{([A-Za-z][\w-]*)\}\}/g, (_m, id: string) => pick(id) ?? `___${id}___`)
}

export function correctCode(q: CodeFillQuestion): string {
  return buildFilledCode(q, (id) => {
    const b = q.blanks.find((x) => x.id === id)
    return b?.options.find((o) => o.id === b.correctOptionId)?.text
  })
}

export function userCode(q: CodeFillQuestion, values: Readonly<Record<string, string>>): string {
  return buildFilledCode(q, (id) => {
    const b = q.blanks.find((x) => x.id === id)
    const text = b?.options.find((o) => o.id === values[id])?.text
    return text ?? `⟨${id}: nevyplnené⟩`
  })
}

export interface TestReport {
  points: number
  max: number
  percent: number
  correct: number
  partial: number
  incorrect: number
  unanswered: number
}

export function summarize(results: readonly QuestionResult[]): TestReport {
  const r: TestReport = { points: 0, max: results.length, percent: 0, correct: 0, partial: 0, incorrect: 0, unanswered: 0 }
  for (const x of results) {
    r.points += x.score
    r[x.status]++
  }
  r.percent = r.max === 0 ? 0 : (r.points / r.max) * 100
  return r
}
