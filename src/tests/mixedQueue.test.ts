import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS, getQuestion } from '../data/registry'
import { buildMixedQueue, countAdjacentRepeats, familyOf } from '../lib/mixedQueue'
import { createSession } from '../lib/session'
import { scoreQuestion } from '../lib/scoring'
import type { ChoiceQuestion } from '../types/question'

const qs = ALL_QUESTIONS.filter((q) => q.id.startsWith('w01-'))

describe('buildMixedQueue', () => {
  it('JSON order: keeps all questions, no adjacent equal families', () => {
    const r = buildMixedQueue(qs, 1, {}, undefined, { shuffle: false })
    expect(r.ids).toHaveLength(qs.length)
    expect(new Set(r.ids).size).toBe(qs.length)
    expect(countAdjacentRepeats(r.ids, getQuestion)).toBe(0)
    expect(r.forcedRepeats).toBe(0)
  })

  it('shuffled: no adjacent equal families for many seeds', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = buildMixedQueue(qs, seed, {}, undefined, { shuffle: true })
      expect(r.ids).toHaveLength(qs.length)
      expect(countAdjacentRepeats(r.ids, getQuestion)).toBe(0)
    }
  })

  it('theory_single/theory_multi and code_single/code_multi are never neighbours when avoidable', () => {
    const r = buildMixedQueue(qs, 99, {}, undefined, { shuffle: true })
    for (let i = 1; i < r.ids.length; i++) {
      const a = familyOf(getQuestion(r.ids[i - 1])!.type)
      const b = familyOf(getQuestion(r.ids[i])!.type)
      expect(a).not.toBe(b)
    }
  })

  it('same seed → same order; different seed → (very likely) different order', () => {
    const a = buildMixedQueue(qs, 1234, {}, 20)
    const b = buildMixedQueue(qs, 1234, {}, 20)
    const c = buildMixedQueue(qs, 4321, {}, 20)
    expect(a).toEqual(b)
    expect(c.ids).not.toEqual(a.ids)
  })

  it('filter with a single type keeps every question and reports unavoidable repeats', () => {
    const fills = qs.filter((q) => q.type === 'code_fill')
    const r = buildMixedQueue(qs, 5, { types: ['code_fill'] })
    expect(r.ids.sort()).toEqual(fills.map((q) => q.id).sort())
    expect(r.forcedRepeats).toBe(fills.length - 1)
  })

  it('unbalanced filter: as few repeats as possible', () => {
    // 12 code_fill + 3 true_false → at most 4 separators … repeats unavoidable but minimal
    const ids = new Set([...qs.filter((q) => q.type === 'code_fill'), ...qs.filter((q) => q.type === 'true_false').slice(0, 3)].map((q) => q.id))
    const r = buildMixedQueue(qs, 7, { ids })
    expect(r.ids).toHaveLength(15)
    expect(countAdjacentRepeats(r.ids, getQuestion)).toBe(12 - 3 - 1)
  })

  it('limit picks a topic-balanced mix without replacement', () => {
    const r = buildMixedQueue(qs, 42, {}, 20)
    expect(r.ids).toHaveLength(20)
    expect(new Set(r.ids).size).toBe(20)
    const topics = new Set(r.ids.map((id) => getQuestion(id)!.topic))
    expect(topics.size).toBeGreaterThanOrEqual(10) // 12 topics in week 1
    expect(countAdjacentRepeats(r.ids, getQuestion)).toBe(0)
  })

  it('empty filter result', () => {
    expect(buildMixedQueue(qs, 1, { topics: ['does_not_exist'] }).ids).toEqual([])
  })
})

describe('session option shuffling', () => {
  it('shuffled option order does not change correctness (scored by ID)', () => {
    const s = createSession({
      id: 's',
      now: 0,
      seed: 777,
      mode: 'practice',
      source: { kind: 'week', weekId: '1' },
      label: 't',
      questions: qs,
      filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
      settings: { shuffleQuestions: true, shuffleOptions: true, scoringMode: 'strict' },
    })!
    const q = getQuestion('w01-002') as ChoiceQuestion
    expect(s.optionOrder['w01-002'].slice().sort()).toEqual(q.options.map((o) => o.id).sort())
    expect(scoreQuestion(q, { kind: 'choice', selected: [...q.correctOptionIds].reverse() }, 'strict').fullyCorrect).toBe(true)
    // true/false keeps a stable order
    expect(s.optionOrder['w01-005']).toEqual(['o1', 'o2'])
    // blanks keep their own option sets
    expect(Object.keys(s.blankOptionOrder['w01-004'])).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6'])
  })
})
