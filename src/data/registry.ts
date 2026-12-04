// Week registry. Question banks are discovered at build time (import.meta.glob, eager)
// from one folder per category and validated before use:
//   src/data/questions/exam/weekNN.json     → Exam Practice
//   src/data/questions/general/weekNN.json  → General Knowledge
// The category comes ONLY from the folder (= source bank), never from difficulty, type or text.
// "All questions" is the dynamic union of both banks by question ID, not a third data source.
// Study notes (src/data/notes/weekNN.json) are loaded lazily, see ./notes.ts.
import type { Question, WeekBank } from '../types/question'
import { WEEK_CATALOG } from './catalog'
import { NOTES_WEEKS } from './notes'
import { validateAll, type ValidationIssue } from './validate'

const examModules = import.meta.glob<unknown>('./questions/exam/week*.json', { eager: true, import: 'default' })
const generalModules = import.meta.glob<unknown>('./questions/general/week*.json', { eager: true, import: 'default' })

export type QuestionCategory = 'general_knowledge' | 'exam_practice'
/** URL segment of a practice pool: /week/:id/practice/:pool */
export type PoolKey = 'general' | 'exam' | 'all'

export const POOL_KEYS: readonly PoolKey[] = ['general', 'exam', 'all']
export const POOL_LABELS: Record<PoolKey, string> = {
  general: 'General Knowledge',
  exam: 'Exam Practice',
  all: 'All Questions',
}
export const POOL_DESCRIPTIONS: Record<PoolKey, string> = {
  general: 'Základy – jednoduchšie otázky na overenie pojmov z poznámok.',
  exam: 'Pôvodné náročné otázky v štýle zápočtu: kód, doplňovanie, výpočty a grafy.',
  all: 'Zmiešaný režim – General Knowledge aj Exam Practice spolu.',
}
export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  general_knowledge: 'General Knowledge',
  exam_practice: 'Exam Practice',
}

export function isPoolKey(v: string | undefined): v is PoolKey {
  return v === 'general' || v === 'exam' || v === 'all'
}

export interface WeekEntry {
  week: number
  /** Route id, e.g. "1". */
  id: string
  title: string
  description: string
  sources: WeekBank['sources']
  /** Exam Practice bank. */
  exam: Question[]
  /** General Knowledge bank. */
  general: Question[]
  /** Union of both banks (exam first), each ID once. */
  questions: Question[]
  /** Bank files that were loaded, e.g. ["exam/week01.json"]. */
  files: string[]
  hasNotes: boolean
  /** True when the week has neither questions nor notes yet (shown as "pripravuje sa"). */
  pending: boolean
  issues: ValidationIssue[]
}

function collect(modules: Record<string, unknown>, folder: string, into: Record<string, unknown>) {
  for (const [path, mod] of Object.entries(modules)) into[`${folder}/${path.slice(path.lastIndexOf('/') + 1)}`] = mod
}

function build() {
  const files: Record<string, unknown> = {}
  collect(examModules, 'exam', files)
  collect(generalModules, 'general', files)
  // validateAll reports (and skips) any file whose question ID already exists in another bank.
  const { banks, issues } = validateAll(files)
  const exam = new Map<number, { file: string; bank: WeekBank }>()
  const general = new Map<number, { file: string; bank: WeekBank }>()
  for (const b of banks) (b.file.startsWith('general/') ? general : exam).set(b.bank.week, b)
  const allWeeks = new Set<number>([...WEEK_CATALOG.map((w) => w.week), ...exam.keys(), ...general.keys(), ...NOTES_WEEKS])

  const weeks: WeekEntry[] = [...allWeeks]
    .sort((a, b) => a - b)
    .map((week) => {
      const meta = WEEK_CATALOG.find((w) => w.week === week)
      const e = exam.get(week)
      const g = general.get(week)
      const nn = String(week).padStart(2, '0')
      const expected = [e?.file ?? `exam/week${nn}.json`, g?.file ?? `general/week${nn}.json`]
      const examQs = e?.bank.questions ?? []
      const generalQs = g?.bank.questions ?? []
      const hasNotes = NOTES_WEEKS.includes(week)
      return {
        week,
        id: String(week),
        title: e?.bank.title ?? g?.bank.title ?? meta?.title ?? `Week ${week}`,
        description: e?.bank.description ?? g?.bank.description ?? '',
        sources: e?.bank.sources ?? g?.bank.sources ?? [],
        exam: examQs,
        general: generalQs,
        questions: [...examQs, ...generalQs],
        files: [e?.file, g?.file].filter((f): f is string => !!f),
        hasNotes,
        pending: examQs.length + generalQs.length === 0 && !hasNotes,
        issues: issues.filter((i) => expected.includes(i.file)),
      }
    })

  const questionIndex = new Map<string, { question: Question; week: WeekEntry; category: QuestionCategory }>()
  for (const w of weeks) {
    for (const q of w.exam) questionIndex.set(q.id, { question: q, week: w, category: 'exam_practice' })
    for (const q of w.general) questionIndex.set(q.id, { question: q, week: w, category: 'general_knowledge' })
  }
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

export function getQuestionCategory(id: string): QuestionCategory | undefined {
  return registry.questionIndex.get(id)?.category
}

/** Questions of one practice pool of a week. */
export function poolQuestions(week: WeekEntry, pool: PoolKey): Question[] {
  return pool === 'general' ? week.general : pool === 'exam' ? week.exam : week.questions
}
