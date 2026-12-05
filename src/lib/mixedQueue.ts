// Builds the question order for a session. Pure, seedable, never drops a selected question.
import type { Difficulty, Origin, Question, QuestionType } from '../types/question'
import { createRng, shuffled } from './rng'

export type Family = 'theory' | 'code_read' | 'code_fill' | 'short_answer' | 'true_false' | 'graph_multi'

export function familyOf(type: QuestionType): Family {
  switch (type) {
    case 'theory_single':
    case 'theory_multi':
      return 'theory'
    case 'code_single':
    case 'code_multi':
      return 'code_read'
    default:
      return type
  }
}

export interface QueueFilters {
  topics?: readonly string[]
  types?: readonly QuestionType[]
  difficulties?: readonly Difficulty[]
  origins?: readonly Origin[]
  /** Restrict to these IDs (e.g. saved / wrong answers). */
  ids?: ReadonlySet<string>
}

export interface QueueOptions {
  /** true = random order (seeded); false = keep JSON order, only repair adjacency. */
  shuffle: boolean
  /**
   * Optional strata for a limited selection (e.g. week × theory/graph in the mixed Ďalšie testy):
   * the subset is picked round-robin across strata (topic-balanced inside each stratum),
   * so every stratum gets an (almost) equal share as long as it has questions.
   */
  stratum?: (q: Question) => string
}

export interface QueueResult {
  ids: string[]
  /** Number of unavoidable same-family neighbours (e.g. user filtered a single type). */
  forcedRepeats: number
}

export function matchesFilters(q: Question, f: QueueFilters): boolean {
  if (f.topics?.length && !f.topics.includes(q.topic)) return false
  if (f.types?.length && !f.types.includes(q.type)) return false
  if (f.difficulties?.length && !f.difficulties.includes(q.difficulty)) return false
  if (f.origins?.length && !f.origins.includes(q.origin)) return false
  if (f.ids && !f.ids.has(q.id)) return false
  return true
}

/** Is it still possible to order `counts` with no equal neighbours, given the previous family? */
function feasible(counts: Map<Family, number>, last: Family | null): boolean {
  let total = 0
  for (const c of counts.values()) total += c
  for (const [f, c] of counts) {
    if (c === 0) continue
    const limit = f === last ? total - c : total - c + 1
    if (c > limit) return false
  }
  return true
}

/** Topic-balanced selection without replacement (round-robin over shuffled topics). */
function balancedPick(pool: Question[], limit: number, rng: () => number): Question[] {
  const byTopic = new Map<string, Question[]>()
  for (const q of shuffled(pool, rng)) {
    const list = byTopic.get(q.topic) ?? []
    list.push(q)
    byTopic.set(q.topic, list)
  }
  const topics = shuffled([...byTopic.keys()], rng)
  const picked: Question[] = []
  while (picked.length < limit) {
    let progressed = false
    for (const t of topics) {
      const list = byTopic.get(t)!
      if (list.length && picked.length < limit) {
        picked.push(list.shift()!)
        progressed = true
      }
    }
    if (!progressed) break
  }
  return picked
}

/** Selection without replacement balanced across strata, topic-balanced inside each stratum. */
export function strataPick(pool: Question[], limit: number, rng: () => number, stratum: (q: Question) => string): Question[] {
  const byStratum = new Map<string, Question[]>()
  for (const q of pool) {
    const k = stratum(q)
    const list = byStratum.get(k) ?? []
    list.push(q)
    byStratum.set(k, list)
  }
  const keys = [...byStratum.keys()].sort()
  // Topic-interleaved order inside each stratum (balancedPick of everything = ordering only).
  const queues = new Map(keys.map((k) => [k, balancedPick(byStratum.get(k)!, byStratum.get(k)!.length, rng)]))
  const order = shuffled(keys, rng)
  const picked: Question[] = []
  while (picked.length < limit) {
    let progressed = false
    for (const k of order) {
      const q = queues.get(k)!.shift()
      if (q && picked.length < limit) {
        picked.push(q)
        progressed = true
      }
    }
    if (!progressed) break
  }
  return picked
}

/** Orders questions so that no two neighbours share a family whenever such an order exists. */
export function arrange(questions: readonly Question[], rng: () => number, shuffle: boolean): QueueResult {
  const remaining = shuffle ? shuffled(questions, rng) : questions.slice()
  const counts = new Map<Family, number>()
  for (const q of remaining) counts.set(familyOf(q.type), (counts.get(familyOf(q.type)) ?? 0) + 1)

  const out: string[] = []
  let last: Family | null = null
  let forcedRepeats = 0

  const take = (idx: number) => {
    const q = remaining.splice(idx, 1)[0]
    const fam = familyOf(q.type)
    counts.set(fam, counts.get(fam)! - 1)
    if (fam === last) forcedRepeats++
    last = fam
    out.push(q.id)
  }

  const canPick = (fam: Family) => {
    if (fam === last) return false
    counts.set(fam, counts.get(fam)! - 1)
    const ok = feasible(counts, fam)
    counts.set(fam, counts.get(fam)! + 1)
    return ok
  }

  while (remaining.length) {
    if (shuffle) {
      // Weighted random choice among families that keep the rest feasible;
      // weights = remaining counts, so more numerous families are preferred and ties are random.
      const candidates = [...counts].filter(([f, c]) => c > 0 && canPick(f))
      if (candidates.length) {
        const total = candidates.reduce((s, [, c]) => s + c, 0)
        let r = rng() * total
        let chosen = candidates[candidates.length - 1][0]
        for (const [f, c] of candidates) {
          r -= c
          if (r < 0) {
            chosen = f
            break
          }
        }
        take(remaining.findIndex((q) => familyOf(q.type) === chosen))
        continue
      }
    } else {
      const idx = remaining.findIndex((q) => canPick(familyOf(q.type)))
      if (idx >= 0) {
        take(idx)
        continue
      }
    }
    // No arrangement without repetition exists: keep everything, take the most numerous family.
    let best: Family | null = null
    for (const [f, c] of counts) if (c > 0 && (best === null || c > counts.get(best)!)) best = f
    take(remaining.findIndex((q) => familyOf(q.type) === best))
  }
  return { ids: out, forcedRepeats }
}

/**
 * buildMixedQueue(questions, seed, filters, limit)
 * - filters questions, optionally picks a topic-balanced subset of `limit`,
 * - orders them without adjacent equal families when possible.
 */
export function buildMixedQueue(
  questions: readonly Question[],
  seed: number,
  filters: QueueFilters = {},
  limit?: number,
  options: QueueOptions = { shuffle: true },
): QueueResult {
  const rng = createRng(seed)
  const seen = new Set<string>()
  const pool = questions.filter((q) => {
    if (seen.has(q.id) || !matchesFilters(q, filters)) return false
    seen.add(q.id)
    return true
  })
  let selected = pool
  if (limit !== undefined && limit > 0 && limit < pool.length) {
    const picked = options.stratum ? strataPick(pool, limit, rng, options.stratum) : balancedPick(pool, limit, rng)
    const pickedIds = new Set(picked.map((q) => q.id))
    selected = pool.filter((q) => pickedIds.has(q.id)) // keep JSON order for non-shuffled mode
  }
  return arrange(selected, rng, options.shuffle)
}

export function countAdjacentRepeats(ids: readonly string[], byId: (id: string) => Question | undefined): number {
  let n = 0
  for (let i = 1; i < ids.length; i++) {
    const a = byId(ids[i - 1])
    const b = byId(ids[i])
    if (a && b && familyOf(a.type) === familyOf(b.type)) n++
  }
  return n
}
