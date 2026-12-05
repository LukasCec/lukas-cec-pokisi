// Creating sessions (attempts at a set of questions). Pure except for ids/time passed in.
import type { Question } from '../types/question'
import { isChoiceQuestion } from '../types/question'
import type { ActiveSession, SessionFilters, SessionSource, Settings } from '../types/session'
import { buildMixedQueue } from './mixedQueue'
import { createRng, deriveSeed, shuffled } from './rng'

export interface OptionOrders {
  optionOrder: string[] | undefined
  blankOptionOrder: Record<string, string[]> | undefined
}

/** Display order of options for one question; true/false keeps its JSON order. */
export function optionOrdersFor(q: Question, seed: number, shuffleOptions: boolean): OptionOrders {
  const rng = createRng(seed)
  if (isChoiceQuestion(q)) {
    const ids = q.options.map((o) => o.id)
    return { optionOrder: shuffleOptions && q.type !== 'true_false' ? shuffled(ids, rng) : ids, blankOptionOrder: undefined }
  }
  if (q.type === 'code_fill') {
    const m: Record<string, string[]> = {}
    for (const b of q.blanks) {
      const ids = b.options.map((o) => o.id)
      m[b.id] = shuffleOptions ? shuffled(ids, rng) : ids
    }
    return { optionOrder: undefined, blankOptionOrder: m }
  }
  return { optionOrder: undefined, blankOptionOrder: undefined }
}

export interface CreateSessionParams {
  id: string
  now: number
  seed: number
  mode: 'practice' | 'test'
  source: SessionSource
  label: string
  questions: readonly Question[]
  filters: SessionFilters
  ids?: ReadonlySet<string>
  limit?: number
  settings: Pick<Settings, 'shuffleQuestions' | 'shuffleOptions' | 'scoringMode'>
  timeLimitMinutes?: number | null
  /** Balanced selection across strata when `limit` cuts the pool (see QueueOptions.stratum). */
  stratum?: (q: Question) => string
}

export function createSession(p: CreateSessionParams): ActiveSession | null {
  const queue = buildMixedQueue(
    p.questions,
    p.seed,
    { topics: p.filters.topics, types: p.filters.types, difficulties: p.filters.difficulties, origins: p.filters.origins, ids: p.ids },
    p.limit,
    { shuffle: p.settings.shuffleQuestions, stratum: p.stratum },
  )
  if (queue.ids.length === 0) return null
  const byId = new Map(p.questions.map((q) => [q.id, q]))
  const optionOrder: Record<string, string[]> = {}
  const blankOptionOrder: Record<string, Record<string, string[]>> = {}
  for (const id of queue.ids) {
    const q = byId.get(id)!
    const o = optionOrdersFor(q, deriveSeed(p.seed, id), p.settings.shuffleOptions)
    if (o.optionOrder) optionOrder[id] = o.optionOrder
    if (o.blankOptionOrder) blankOptionOrder[id] = o.blankOptionOrder
  }
  return {
    id: p.id,
    mode: p.mode,
    source: p.source,
    label: p.label,
    filters: p.filters,
    order: queue.ids,
    optionOrder,
    blankOptionOrder,
    currentIndex: 0,
    drafts: {},
    evaluated: {},
    tries: {},
    flags: [],
    seed: p.seed,
    shuffle: p.settings.shuffleQuestions,
    scoringMode: p.settings.scoringMode,
    startedAt: p.now,
    deadline: p.mode === 'test' && p.timeLimitMinutes ? p.now + p.timeLimitMinutes * 60_000 : null,
    submittedAt: null,
    forcedRepeats: queue.forcedRepeats,
  }
}

export function sessionPath(s: Pick<ActiveSession, 'source'>): string {
  if (s.source.kind === 'week') return `/practice/${s.source.weekId}`
  return `/practice/${s.source.kind}`
}

/** Page to return to after a session (week pool page, saved, review). */
export function sourceReturnPath(source: SessionSource): string {
  if (source.kind === 'week') return source.pool ? `/week/${source.weekId}/practice/${source.pool}` : `/week/${source.weekId}`
  if (source.kind === 'additional') return `/additional-tests/${source.scope}`
  return `/${source.kind}`
}
