import { afterEach, describe, expect, it, vi } from 'vitest'
import { reducer, type StudyState } from '../app/store'
import { DEFAULT_SETTINGS, KEYS, parseActive, parseAttempts, parseBackup, parseSettings, readSlice, writeSlice, parseSaved } from '../lib/storage'
import { createSession } from '../lib/session'
import { ALL_QUESTIONS } from '../data/registry'
import type { AttemptRecord } from '../types/attempt'

const rec = (over: Partial<AttemptRecord> = {}): AttemptRecord => ({
  attemptId: 'a1',
  questionId: 'w01-001',
  sessionId: 's1',
  mode: 'practice',
  answer: { kind: 'choice', selected: ['o1'] },
  score: 0,
  fullyCorrect: false,
  status: 'incorrect',
  answeredAt: 1,
  scoringMode: 'strict',
  ...over,
})

const empty = (): StudyState => ({ saved: {}, attempts: [], active: null, settings: { ...DEFAULT_SETTINGS } })

const session = () =>
  createSession({
    id: 's1',
    now: 1000,
    seed: 1,
    mode: 'test',
    source: { kind: 'week', weekId: '1' },
    label: 'x',
    questions: ALL_QUESTIONS.filter((q) => q.id.startsWith('w01-')),
    filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
    limit: 5,
    settings: { shuffleQuestions: true, shuffleOptions: true, scoringMode: 'strict' },
    timeLimitMinutes: 10,
  })!

afterEach(() => vi.restoreAllMocks())

describe('storage', () => {
  it('corrupt JSON → safe default + problem message, no throw', () => {
    localStorage.setItem(KEYS.attempts, '{not json')
    const r = readSlice('attempts', parseAttempts)
    expect(r.value).toEqual([])
    expect(r.problem).toMatch(/poškodené/)
  })

  it('wrong version is reported', () => {
    localStorage.setItem(KEYS.saved, JSON.stringify({ v: 99, data: {} }))
    expect(readSlice('saved', parseSaved).problem).toMatch(/verziu/)
  })

  it('invalid attempt entries are dropped, duplicates removed', () => {
    const r = parseAttempts([rec(), rec(), { foo: 1 }, rec({ attemptId: 'a2' })])
    expect(r.value.map((a) => a.attemptId)).toEqual(['a1', 'a2'])
    expect(r.problem).toMatch(/1 záznamov/)
  })

  it('settings merge with defaults', () => {
    expect(parseSettings({ theme: 'dark', testSize: -5 }).value).toMatchObject({ theme: 'dark', testSize: 20, scoringMode: 'strict' })
  })

  it('QuotaExceededError is reported, not thrown', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(writeSlice('saved', { a: 1 })).toMatch(/QuotaExceededError/)
  })

  it('SecurityError on read is reported', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('no', 'SecurityError')
    })
    expect(readSlice('saved', parseSaved)).toEqual({ value: {}, problem: expect.stringMatching(/SecurityError/) })
  })

  it('active session: unknown IDs are dropped, all-unknown → null', () => {
    const s = session()
    const withUnknown = { ...s, order: ['zzz-1', ...s.order] }
    const r = parseActive(withUnknown, (id) => id.startsWith('w01-'))
    expect(r.value?.order).toEqual(s.order)
    expect(r.problem).toMatch(/1 otázok/)
    expect(parseActive({ ...s, order: ['zzz'] }, () => false).value).toBeNull()
    expect(parseActive({ garbage: true }, () => true).value).toBeNull()
  })

  it('backup parsing validates app marker', () => {
    expect(parseBackup('{}').error).toMatch(/nie je záloha/)
    expect(parseBackup('nope').error).toMatch(/JSON/)
    const ok = parseBackup(JSON.stringify({ app: 'pokisi-study-lab', version: 1, saved: { 'w01-001': 5 }, attempts: [rec()], settings: {} }))
    expect(ok.backup?.attempts).toHaveLength(1)
  })
})

describe('reducer', () => {
  it('addAttempts is idempotent by attemptId (double submit / StrictMode)', () => {
    let s = reducer(empty(), { type: 'addAttempts', records: [rec()] })
    s = reducer(s, { type: 'addAttempts', records: [rec()] })
    expect(s.attempts).toHaveLength(1)
  })

  it('toggleSaved adds and removes; removing a bookmark keeps attempts', () => {
    let s = reducer(empty(), { type: 'addAttempts', records: [rec()] })
    s = reducer(s, { type: 'toggleSaved', questionId: 'w01-001', now: 5 })
    expect(s.saved).toEqual({ 'w01-001': 5 })
    s = reducer(s, { type: 'removeSaved', questionId: 'w01-001' })
    expect(s.saved).toEqual({})
    expect(s.attempts).toHaveLength(1)
  })

  it('submitTest happens exactly once and locks drafts', () => {
    let s: StudyState = { ...empty(), active: session() }
    const q = s.active!.order[0]
    s = reducer(s, { type: 'setDraft', sessionId: 's1', questionId: q, answer: { kind: 'choice', selected: ['o1'] } })
    s = reducer(s, { type: 'submitTest', sessionId: 's1', records: [rec({ attemptId: 'x', questionId: q })], now: 2000 })
    const after = reducer(s, { type: 'submitTest', sessionId: 's1', records: [rec({ attemptId: 'y', questionId: q })], now: 3000 })
    expect(after).toBe(s)
    expect(s.attempts).toHaveLength(1)
    expect(s.active!.submittedAt).toBe(2000)
    const locked = reducer(s, { type: 'setDraft', sessionId: 's1', questionId: q, answer: { kind: 'choice', selected: ['o2'] } })
    expect(locked).toBe(s)
  })

  it('practice evaluate stores once; retry clears answer but keeps history', () => {
    const p = { ...session(), mode: 'practice' as const, deadline: null }
    let s: StudyState = { ...empty(), active: p }
    const q = p.order[0]
    const r = rec({ attemptId: 's1:q:0', questionId: q })
    s = reducer(s, { type: 'evaluate', sessionId: 's1', record: r })
    s = reducer(s, { type: 'evaluate', sessionId: 's1', record: { ...r, attemptId: 'other' } })
    expect(s.attempts).toHaveLength(1)
    expect(s.active!.evaluated[q]).toBe('s1:q:0')
    s = reducer(s, { type: 'retry', sessionId: 's1', questionId: q })
    expect(s.active!.evaluated[q]).toBeUndefined()
    expect(s.active!.drafts[q]).toBeUndefined()
    expect(s.active!.tries[q]).toBe(1)
    expect(s.attempts).toHaveLength(1)
  })

  it('actions for a stale session id are ignored', () => {
    const s: StudyState = { ...empty(), active: session() }
    expect(reducer(s, { type: 'goTo', sessionId: 'other', index: 3 })).toBe(s)
  })
})
