import { describe, expect, it } from 'vitest'
import { getQuestion } from '../data/registry'
import { correctCode, scoreQuestion, summarize, userCode } from '../lib/scoring'
import type { ChoiceQuestion, CodeFillQuestion, ShortAnswerQuestion } from '../types/question'

const choice = (id: string) => getQuestion(id) as ChoiceQuestion
const fill = (id: string) => getQuestion(id) as CodeFillQuestion
const short = (id: string) => getQuestion(id) as ShortAnswerQuestion

describe('choice scoring', () => {
  it('theory_single: right = 1, wrong = 0, empty = unanswered', () => {
    const q = choice('w01-010')
    expect(scoreQuestion(q, { kind: 'choice', selected: ['o1'] }, 'strict')).toMatchObject({ score: 1, fullyCorrect: true, status: 'correct' })
    expect(scoreQuestion(q, { kind: 'choice', selected: ['o2'] }, 'partial')).toMatchObject({ score: 0, fullyCorrect: false, status: 'incorrect' })
    expect(scoreQuestion(q, undefined, 'strict')).toMatchObject({ score: 0, fullyCorrect: false, status: 'unanswered' })
  })

  it('true_false reads IDs from JSON', () => {
    const q = choice('w01-005') // correct: o2 = Nepravda
    expect(scoreQuestion(q, { kind: 'choice', selected: ['o2'] }, 'strict').fullyCorrect).toBe(true)
    expect(scoreQuestion(q, { kind: 'choice', selected: ['o1'] }, 'strict').fullyCorrect).toBe(false)
  })

  it('multi: exact set match regardless of order; one mistake is not fully correct', () => {
    const q = choice('w01-002') // o1,o3,o4
    expect(scoreQuestion(q, { kind: 'choice', selected: ['o4', 'o1', 'o3'] }, 'strict').fullyCorrect).toBe(true)
    const oneMissing = scoreQuestion(q, { kind: 'choice', selected: ['o1', 'o3'] }, 'strict')
    expect(oneMissing.fullyCorrect).toBe(false)
    expect(oneMissing.score).toBe(0)
    const partial = scoreQuestion(q, { kind: 'choice', selected: ['o1', 'o3'] }, 'partial')
    expect(partial.score).toBeCloseTo(2 / 3)
    expect(partial.status).toBe('partial')
  })

  it('partial formula max(0, TP/|C| − FP/|W|) stays in [0,1]', () => {
    const q = choice('w01-002') // 3 correct, 2 wrong
    const r = scoreQuestion(q, { kind: 'choice', selected: ['o1', 'o2'] }, 'partial')
    expect(r.score).toBe(0) // 1/3 − 1/2 < 0 → clamped to 0
    const r2 = scoreQuestion(q, { kind: 'choice', selected: ['o1', 'o3', 'o2'] }, 'partial')
    expect(r2.score).toBeCloseTo(2 / 3 - 1 / 2)
    const all = scoreQuestion(q, { kind: 'choice', selected: ['o1', 'o2', 'o3', 'o4', 'o5'] }, 'partial')
    expect(all.score).toBeGreaterThanOrEqual(0)
    expect(all.score).toBeLessThan(1)
    expect(all.fullyCorrect).toBe(false)
  })

  it('select_false: correct IDs are the ones to mark – UI must not negate again', () => {
    const q = choice('w01-014')
    expect(q.instruction).toBe('select_false')
    const r = scoreQuestion(q, { kind: 'choice', selected: ['o2', 'o3', 'o5'] }, 'strict')
    expect(r.fullyCorrect).toBe(true)
    // marking the TRUE statements is wrong
    expect(scoreQuestion(q, { kind: 'choice', selected: ['o1', 'o4'] }, 'strict').fullyCorrect).toBe(false)
  })

  it('code_single / code_multi / graph_multi', () => {
    expect(scoreQuestion(choice('w01-008'), { kind: 'choice', selected: ['o1'] }, 'strict').fullyCorrect).toBe(true)
    expect(scoreQuestion(choice('w01-011'), { kind: 'choice', selected: ['o1', 'o2', 'o3', 'o5'] }, 'strict').fullyCorrect).toBe(true)
    expect(scoreQuestion(choice('w01-006'), { kind: 'choice', selected: ['o1', 'o3'] }, 'strict').fullyCorrect).toBe(true)
    expect(scoreQuestion(choice('w01-006'), { kind: 'choice', selected: ['o1'] }, 'strict').fullyCorrect).toBe(false)
  })
})

describe('code_fill scoring', () => {
  it('3 of 4 filled correctly → 3/4, 75 %', () => {
    // build a synthetic 4-blank question from w01-004 (6 blanks) by checking 3 correct + 1 wrong + rest wrong
    const q = fill('w01-004')
    const four: CodeFillQuestion = { ...q, blanks: q.blanks.slice(0, 4), code: 'a({{b1}}) b({{b2}}) c({{b3}}) d({{b4}})' }
    const r = scoreQuestion(four, { kind: 'fill', values: { b1: 'o1', b2: 'o1', b3: 'o1', b4: 'o2' } }, 'strict')
    expect(r.correctParts).toBe(3)
    expect(r.totalParts).toBe(4)
    expect(r.score).toBe(0.75)
    expect(r.status).toBe('partial')
  })

  it('scores by option ID, not by text or index', () => {
    const q = fill('w01-004')
    // b3 and b4 both contain the text "te.max()" but with different IDs
    const r = scoreQuestion(q, { kind: 'fill', values: { b4: 'o2' } }, 'strict') // o2 = te.max() in b4 → wrong
    expect(r.detail.kind === 'parts' && r.detail.parts.find((p) => p.id === 'b4')!.status).toBe('incorrect')
  })

  it('correct code has no placeholders; user code marks unfilled tokens', () => {
    const q = fill('w01-004')
    const code = correctCode(q)
    expect(code).not.toMatch(/\{\{b\d+\}\}/)
    expect(code).toContain('TimeSeriesSplit(n_splits=5, gap=2)')
    expect(code).toContain('mean_absolute_error(y[te], pred)')
    expect(userCode(q, { b1: 'o1' })).toContain('⟨b2: nevyplnené⟩')
  })
})

describe('short_answer scoring', () => {
  it('shape fields per part', () => {
    const q = short('w01-003')
    const r = scoreQuestion(q, { kind: 'short', values: { f1: '(331, 12)', f2: '[83,10]', f3: '248,10', f4: '(83, 1)' } }, 'strict')
    expect(r.correctParts).toBe(3)
    expect(r.score).toBe(0.75)
  })

  it('number tolerance from JSON and default 1e-6; comma accepted', () => {
    const q = short('w01-068')
    const r = scoreQuestion(q, { kind: 'short', values: { f1: '1,5', f2: '0.75', f3: '0,8333' } }, 'strict')
    expect(r.fullyCorrect).toBe(true)
    const r2 = scoreQuestion(q, { kind: 'short', values: { f1: '1.50001', f2: '0.75', f3: '0.83' } }, 'strict')
    expect(r2.correctParts).toBe(1)
  })

  it('empty answer is not zero and not correct', () => {
    const q = short('w01-016') // f4 expected 0
    const r = scoreQuestion(q, { kind: 'short', values: { f4: '' } }, 'strict')
    expect(r.status).toBe('unanswered')
    expect(r.correctParts).toBe(0)
    const r2 = scoreQuestion(q, { kind: 'short', values: { f4: '0' } }, 'strict')
    expect(r2.correctParts).toBe(1)
  })
})

describe('summary', () => {
  it('counts statuses and points', () => {
    const q = choice('w01-010')
    const s = summarize([
      scoreQuestion(q, { kind: 'choice', selected: ['o1'] }, 'strict'),
      scoreQuestion(q, { kind: 'choice', selected: ['o2'] }, 'strict'),
      scoreQuestion(q, undefined, 'strict'),
    ])
    expect(s).toMatchObject({ points: 1, max: 3, correct: 1, incorrect: 1, unanswered: 1, partial: 0 })
    expect(s.percent).toBeCloseTo(33.333, 2)
  })
})
