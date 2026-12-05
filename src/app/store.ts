// Central study state: pure reducer + types. Provider lives in StoreProvider.tsx.
import type { Answer, AttemptRecord } from '../types/attempt'
import type { ActiveSession, Settings } from '../types/session'
import type { SavedMap } from '../lib/storage'

export interface StudyState {
  saved: SavedMap
  attempts: AttemptRecord[]
  active: ActiveSession | null
  settings: Settings
}

export type Action =
  | { type: 'toggleSaved'; questionId: string; now: number }
  | { type: 'removeSaved'; questionId: string }
  | { type: 'addAttempts'; records: AttemptRecord[] }
  | { type: 'setSettings'; patch: Partial<Settings> }
  | { type: 'startSession'; session: ActiveSession }
  | { type: 'clearSession' }
  | { type: 'setDraft'; sessionId: string; questionId: string; answer: Answer }
  | { type: 'goTo'; sessionId: string; index: number }
  | { type: 'evaluate'; sessionId: string; record: AttemptRecord }
  | {
      type: 'retry'
      sessionId: string
      questionId: string
      optionOrder?: string[]
      blankOptionOrder?: Record<string, string[]>
    }
  | { type: 'toggleFlag'; sessionId: string; questionId: string }
  | { type: 'submitTest'; sessionId: string; records: AttemptRecord[]; now: number }
  | { type: 'replace'; slice: 'saved'; value: SavedMap }
  | { type: 'replace'; slice: 'attempts'; value: AttemptRecord[] }
  | { type: 'replace'; slice: 'active'; value: ActiveSession | null }
  | { type: 'replace'; slice: 'settings'; value: Settings }
  | { type: 'resetProgress' }
  | { type: 'resetSaved' }
  /** Removes history of the given questions only (one category); other categories stay untouched. */
  | { type: 'resetQuestions'; questionIds: string[]; dropActiveSource?: 'additional' }

function mergeAttempts(existing: AttemptRecord[], incoming: AttemptRecord[]): AttemptRecord[] {
  const ids = new Set(existing.map((a) => a.attemptId))
  const fresh = incoming.filter((a) => {
    if (ids.has(a.attemptId)) return false
    ids.add(a.attemptId)
    return true
  })
  return fresh.length ? [...existing, ...fresh] : existing
}

function withSession(state: StudyState, sessionId: string, fn: (s: ActiveSession) => ActiveSession | null): StudyState {
  if (!state.active || state.active.id !== sessionId) return state
  const next = fn(state.active)
  return next === state.active ? state : { ...state, active: next }
}

export function reducer(state: StudyState, action: Action): StudyState {
  switch (action.type) {
    case 'toggleSaved': {
      const saved = { ...state.saved }
      if (saved[action.questionId] !== undefined) delete saved[action.questionId]
      else saved[action.questionId] = action.now
      return { ...state, saved }
    }
    case 'removeSaved': {
      if (state.saved[action.questionId] === undefined) return state
      const saved = { ...state.saved }
      delete saved[action.questionId]
      return { ...state, saved }
    }
    case 'addAttempts': {
      const attempts = mergeAttempts(state.attempts, action.records)
      return attempts === state.attempts ? state : { ...state, attempts }
    }
    case 'setSettings':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'startSession':
      return { ...state, active: action.session }
    case 'clearSession':
      return state.active ? { ...state, active: null } : state
    case 'setDraft':
      return withSession(state, action.sessionId, (s) => {
        if (s.evaluated[action.questionId] || s.submittedAt !== null) return s // locked
        return { ...s, drafts: { ...s.drafts, [action.questionId]: action.answer } }
      })
    case 'goTo':
      return withSession(state, action.sessionId, (s) => {
        const index = Math.min(Math.max(0, action.index), s.order.length - 1)
        return index === s.currentIndex ? s : { ...s, currentIndex: index }
      })
    case 'evaluate': {
      const { record } = action
      const s = state.active
      if (!s || s.id !== action.sessionId || s.mode !== 'practice' || s.evaluated[record.questionId]) return state
      return {
        ...state,
        attempts: mergeAttempts(state.attempts, [record]),
        active: {
          ...s,
          drafts: { ...s.drafts, [record.questionId]: record.answer },
          evaluated: { ...s.evaluated, [record.questionId]: record.attemptId },
        },
      }
    }
    case 'retry':
      return withSession(state, action.sessionId, (s) => {
        if (!s.evaluated[action.questionId]) return s
        const evaluated = { ...s.evaluated }
        delete evaluated[action.questionId]
        const drafts = { ...s.drafts }
        delete drafts[action.questionId]
        return {
          ...s,
          evaluated,
          drafts,
          tries: { ...s.tries, [action.questionId]: (s.tries[action.questionId] ?? 0) + 1 },
          optionOrder: action.optionOrder ? { ...s.optionOrder, [action.questionId]: action.optionOrder } : s.optionOrder,
          blankOptionOrder: action.blankOptionOrder
            ? { ...s.blankOptionOrder, [action.questionId]: action.blankOptionOrder }
            : s.blankOptionOrder,
        }
      })
    case 'toggleFlag':
      return withSession(state, action.sessionId, (s) => ({
        ...s,
        flags: s.flags.includes(action.questionId)
          ? s.flags.filter((f) => f !== action.questionId)
          : [...s.flags, action.questionId],
      }))
    case 'submitTest': {
      const s = state.active
      // Submitting twice (double click, timer + click, StrictMode) is a no-op.
      if (!s || s.id !== action.sessionId || s.mode !== 'test' || s.submittedAt !== null) return state
      return {
        ...state,
        attempts: mergeAttempts(state.attempts, action.records),
        active: { ...s, submittedAt: action.now, currentIndex: 0 },
      }
    }
    case 'replace':
      return { ...state, [action.slice]: action.value }
    case 'resetProgress':
      return { ...state, attempts: [], active: null }
    case 'resetSaved':
      return { ...state, saved: {} }
    case 'resetQuestions': {
      const ids = new Set(action.questionIds)
      const attempts = state.attempts.filter((a) => !ids.has(a.questionId))
      const dropActive = !!state.active && !!action.dropActiveSource && state.active.source.kind === action.dropActiveSource
      return { ...state, attempts, active: dropActive ? null : state.active }
    }
  }
}
