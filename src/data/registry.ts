// Week registry. Every src/data/weeks/weekNN.json is picked up automatically
// at build time (import.meta.glob, eager) and validated before use.
import type { Question, WeekBank } from '../types/question'
import { WEEK_CATALOG } from './catalog'
import { validateAll, type ValidationIssue } from './validate'

const modules = import.meta.glob<unknown>('./weeks/week*.json', { eager: true, import: 'default' })

export interface WeekEntry {
  week: number
  /** Route id, e.g. "1". */
  id: string
  title: string
  description: string
  sources: WeekBank['sources']
  questions: Question[]
  file: string | null
  /** True when the week has no question file yet (shown as "pripravuje sa"). */
  pending: boolean
  issues: ValidationIssue[]
}

function build() {
  const files: Record<string, unknown> = {}
  for (const [path, mod] of Object.entries(modules)) files[path.replace('./weeks/', '')] = mod
  const { banks, issues } = validateAll(files)
  const byWeek = new Map(banks.map((b) => [b.bank.week, b]))
  const allWeeks = new Set<number>([...WEEK_CATALOG.map((w) => w.week), ...byWeek.keys()])

  const weeks: WeekEntry[] = [...allWeeks]
    .sort((a, b) => a - b)
    .map((week) => {
      const meta = WEEK_CATALOG.find((w) => w.week === week)
      const loaded = byWeek.get(week)
      const fileName = `week${String(week).padStart(2, '0')}.json`
      const weekIssues = issues.filter((i) => i.file === (loaded?.file ?? fileName))
      return {
        week,
        id: String(week),
        title: loaded?.bank.title ?? meta?.title ?? `Week ${week}`,
        description: loaded?.bank.description ?? '',
        sources: loaded?.bank.sources ?? [],
        questions: loaded?.bank.questions ?? [],
        file: loaded?.file ?? null,
        pending: !loaded,
        issues: weekIssues,
      }
    })

  const questionIndex = new Map<string, { question: Question; week: WeekEntry }>()
  for (const w of weeks) for (const q of w.questions) questionIndex.set(q.id, { question: q, week: w })
  return { weeks, issues, questionIndex }
}

const registry = build()

export const WEEKS: readonly WeekEntry[] = registry.weeks
export const DATA_ISSUES: readonly ValidationIssue[] = registry.issues
export const ALL_QUESTIONS: readonly Question[] = WEEKS.flatMap((w) => w.questions)

export function getWeek(id: string | undefined): WeekEntry | undefined {
  return WEEKS.find((w) => w.id === id)
}

export function getQuestion(id: string): Question | undefined {
  return registry.questionIndex.get(id)?.question
}

export function getQuestionWeek(id: string): WeekEntry | undefined {
  return registry.questionIndex.get(id)?.week
}
