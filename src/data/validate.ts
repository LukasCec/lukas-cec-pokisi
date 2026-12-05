// Runtime validation of question bank files.
// IMPORTANT: this module has no runtime imports, so the Node CLI
// (scripts/validate-questions.mjs) can load it directly via type stripping.
import type {
  Blank,
  QuestionChart,
  ChoiceOption,
  Question,
  ShortField,
  TableData,
  WeekBank,
} from '../types/question.ts'

export interface ValidationIssue {
  file: string
  questionId?: string
  message: string
}

export interface ValidationResult {
  bank: WeekBank | null
  issues: ValidationIssue[]
}

const QUESTION_TYPES = [
  'theory_single',
  'theory_multi',
  'true_false',
  'code_single',
  'code_multi',
  'code_fill',
  'short_answer',
  'graph_multi',
] as const
const CHOICE_TYPES = new Set<string>([
  'theory_single',
  'theory_multi',
  'true_false',
  'code_single',
  'code_multi',
  'graph_multi',
])
const SINGLE_TYPES = new Set<string>(['theory_single', 'true_false', 'code_single'])
const DIFFICULTIES = new Set<string>(['easy', 'medium', 'hard'])
const ORIGINS = new Set<string>(['course_inspired', 'discord_inspired', 'original', 'experiment'])
const INSTRUCTIONS = new Set<string>(['select_true', 'select_false'])
const FIELD_KINDS = new Set<string>(['integer', 'number', 'shape'])

/** Matches placeholders like {{b1}} inside code_fill templates. */
export const PLACEHOLDER_RE = /\{\{([A-Za-z][\w-]*)\}\}/g

type Rec = Record<string, unknown>

function isRec(v: unknown): v is Rec {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}
function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

export function extractPlaceholders(code: string): string[] {
  return Array.from(code.matchAll(PLACEHOLDER_RE), (m) => m[1])
}

export interface ValidateOptions {
  /**
   * Accept `lazy-image:<questionId>` as chart.src. Only the app registry sets this: the production
   * build moves embedded chart PNGs out of the bank into lazily loaded chunks (vite.config.ts).
   * Source files and the CLI validator always require the PNG data URI.
   */
  allowLazyImages?: boolean
}

export const LAZY_IMAGE_PREFIX = 'lazy-image:'

export function validateWeekBank(raw: unknown, file: string, opts: ValidateOptions = {}): ValidationResult {
  const issues: ValidationIssue[] = []
  const push = (message: string, questionId?: string) => issues.push({ file, questionId, message })

  if (!isRec(raw)) {
    push('Koreň súboru musí byť objekt.')
    return { bank: null, issues }
  }
  if (raw.schemaVersion !== 1) push(`Nepodporovaná schemaVersion: ${String(raw.schemaVersion)} (očakávaná 1).`)
  if (!Number.isInteger(raw.week) || (raw.week as number) < 1) push('Pole "week" musí byť kladné celé číslo.')
  if (!isNonEmptyString(raw.title)) push('Chýba "title".')
  if (typeof raw.description !== 'string') push('Chýba "description".')
  if (!Array.isArray(raw.sources)) push('"sources" musí byť pole.')
  else
    raw.sources.forEach((s, i) => {
      if (!isRec(s) || !isNonEmptyString(s.title) || !isNonEmptyString(s.url))
        push(`sources[${i}] musí mať title a url.`)
      else if (!/^https?:\/\//.test(s.url)) push(`sources[${i}].url musí začínať http(s)://.`)
    })
  if (!Array.isArray(raw.questions)) {
    push('"questions" musí byť pole.')
    return { bank: null, issues }
  }

  const seen = new Set<string>()
  raw.questions.forEach((q, index) => {
    const label = isRec(q) && isNonEmptyString(q.id) ? q.id : `#${index}`
    if (!isRec(q)) {
      push(`Otázka na pozícii ${index} nie je objekt.`)
      return
    }
    if (!isNonEmptyString(q.id)) push(`Otázka na pozícii ${index} nemá "id".`)
    else if (seen.has(q.id)) push('Duplicitné ID otázky.', q.id)
    else seen.add(q.id)
    validateQuestion(q, (m) => push(m, label), opts)
  })

  if (issues.length > 0) return { bank: null, issues }
  return { bank: raw as unknown as WeekBank, issues }
}

function validateOptions(opts: unknown, where: string, err: (m: string) => void): ChoiceOption[] | null {
  if (!Array.isArray(opts) || opts.length < 2) {
    err(`${where}: potrebné sú aspoň 2 možnosti.`)
    return null
  }
  const ids = new Set<string>()
  let ok = true
  opts.forEach((o, i) => {
    if (!isRec(o) || !isNonEmptyString(o.id) || typeof o.text !== 'string' || o.text.length === 0) {
      err(`${where}: možnosť ${i} musí mať id a text.`)
      ok = false
      return
    }
    if (typeof o.explanation !== 'string') {
      err(`${where}: možnosť ${o.id} nemá explanation.`)
      ok = false
    }
    if (ids.has(o.id)) {
      err(`${where}: duplicitné ID možnosti "${o.id}".`)
      ok = false
    }
    ids.add(o.id)
  })
  return ok ? (opts as ChoiceOption[]) : null
}

function validateTable(t: unknown, err: (m: string) => void): t is TableData {
  if (!isRec(t) || !Array.isArray(t.headers) || !Array.isArray(t.rows)) {
    err('table musí mať headers a rows.')
    return false
  }
  if (!t.headers.every((h) => typeof h === 'string')) err('table.headers musia byť reťazce.')
  t.rows.forEach((r, i) => {
    if (!Array.isArray(r) || r.length !== (t.headers as unknown[]).length)
      err(`table.rows[${i}] nemá rovnaký počet buniek ako headers.`)
    else if (!r.every((c) => typeof c === 'string' || isFiniteNumber(c)))
      err(`table.rows[${i}] obsahuje nepodporovanú hodnotu.`)
  })
  return true
}

/** PNG data URI: prefix + non-empty base64 payload. External URLs are never allowed. */
export const PNG_DATA_URI_RE = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/

function validateChart(c: unknown, err: (m: string) => void, opts: ValidateOptions): c is QuestionChart {
  if (!isRec(c)) {
    err('graph_multi vyžaduje objekt chart.')
    return false
  }
  if (c.kind === 'image') {
    // Pre-rendered chart: no axes / x / series required.
    const lazy = opts.allowLazyImages && typeof c.src === 'string' && /^lazy-image:[\w-]+$/.test(c.src)
    if (!lazy && (typeof c.src !== 'string' || !PNG_DATA_URI_RE.test(c.src))) err('chart.src musí byť PNG data URI (data:image/png;base64,...).')
    if (!isNonEmptyString(c.alt) || c.alt.trim().length < 10) err('chart.alt musí byť zmysluplný popis obrázka.')
    if (c.caption !== undefined && typeof c.caption !== 'string') err('chart.caption musí byť text.')
    for (const k of Object.keys(c)) if (!['kind', 'src', 'alt', 'caption'].includes(k)) err(`chart (image) má nepodporované pole "${k}".`)
    return true
  }
  if (c.kind !== 'line' && c.kind !== 'bar') err(`chart.kind "${String(c.kind)}" nie je podporovaný (line|bar|image).`)
  if (!isNonEmptyString(c.xLabel) || !isNonEmptyString(c.yLabel)) err('chart musí mať xLabel a yLabel.')
  if (!Array.isArray(c.x) || c.x.length === 0) {
    err('chart.x musí byť neprázdne pole.')
    return false
  }
  if (!c.x.every((v) => typeof v === 'string' || isFiniteNumber(v))) err('chart.x obsahuje neplatnú hodnotu.')
  if (!Array.isArray(c.series) || c.series.length === 0) {
    err('chart.series musí byť neprázdne pole.')
    return false
  }
  const xLen = c.x.length
  c.series.forEach((s, i) => {
    if (!isRec(s) || !isNonEmptyString(s.name) || !Array.isArray(s.values)) {
      err(`chart.series[${i}] musí mať name a values.`)
      return
    }
    if (s.values.length !== xLen) err(`chart.series "${s.name}" má ${s.values.length} hodnôt, x má ${xLen}.`)
    if (!s.values.every(isFiniteNumber)) err(`chart.series "${s.name}" obsahuje nečíselnú hodnotu.`)
  })
  if (c.yMin !== undefined && !isFiniteNumber(c.yMin)) err('chart.yMin musí byť číslo.')
  if (c.yMax !== undefined && !isFiniteNumber(c.yMax)) err('chart.yMax musí byť číslo.')
  if (isFiniteNumber(c.yMin) && isFiniteNumber(c.yMax) && c.yMin >= c.yMax) err('chart.yMin musí byť menšie ako yMax.')
  if (c.caption !== undefined && typeof c.caption !== 'string') err('chart.caption musí byť text.')
  return true
}

function validateBlanks(code: string, blanks: unknown, err: (m: string) => void): Blank[] | null {
  if (!Array.isArray(blanks) || blanks.length === 0) {
    err('code_fill vyžaduje neprázdne pole blanks.')
    return null
  }
  const tokens = extractPlaceholders(code)
  const counts = new Map<string, number>()
  for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1)
  for (const [t, n] of counts) if (n > 1) err(`Placeholder {{${t}}} sa v kóde vyskytuje ${n}×, povolený je práve 1×.`)
  const blankIds = new Set<string>()
  blanks.forEach((b, i) => {
    if (!isRec(b) || !isNonEmptyString(b.id)) {
      err(`blanks[${i}] nemá id.`)
      return
    }
    if (blankIds.has(b.id)) err(`Duplicitné ID blanku "${b.id}".`)
    blankIds.add(b.id)
    if (!counts.has(b.id)) err(`Blank "${b.id}" nemá v kóde placeholder (osirelý blank).`)
    const opts = validateOptions(b.options, `blank ${b.id}`, err)
    if (opts && !opts.some((o) => o.id === b.correctOptionId))
      err(`Blank "${b.id}": correctOptionId "${String(b.correctOptionId)}" neexistuje.`)
    if (!isNonEmptyString(b.explanation)) err(`Blank "${b.id}" nemá explanation.`)
  })
  for (const t of counts.keys()) if (!blankIds.has(t)) err(`Placeholder {{${t}}} nemá definovaný blank.`)
  return blanks as Blank[]
}

function validateFields(fields: unknown, err: (m: string) => void): ShortField[] | null {
  if (!Array.isArray(fields) || fields.length === 0) {
    err('short_answer vyžaduje neprázdne pole fields.')
    return null
  }
  const ids = new Set<string>()
  fields.forEach((f, i) => {
    if (!isRec(f) || !isNonEmptyString(f.id) || !isNonEmptyString(f.label)) {
      err(`fields[${i}] musí mať id a label.`)
      return
    }
    if (ids.has(f.id)) err(`Duplicitné ID poľa "${f.id}".`)
    ids.add(f.id)
    if (!FIELD_KINDS.has(f.kind as string)) err(`Pole "${f.id}": nepodporovaný kind "${String(f.kind)}".`)
    if (!isNonEmptyString(f.explanation)) err(`Pole "${f.id}" nemá explanation.`)
    if (f.kind === 'integer' && !Number.isInteger(f.expected)) err(`Pole "${f.id}": expected musí byť celé číslo.`)
    if (f.kind === 'number' && !isFiniteNumber(f.expected)) err(`Pole "${f.id}": expected musí byť konečné číslo.`)
    if (
      f.kind === 'shape' &&
      !(
        Array.isArray(f.expected) &&
        f.expected.length > 0 &&
        f.expected.every((d) => Number.isInteger(d) && (d as number) >= 0)
      )
    )
      err(`Pole "${f.id}": expected musí byť neprázdne pole nezáporných celých čísel.`)
    if (f.tolerance !== undefined && !(isFiniteNumber(f.tolerance) && f.tolerance >= 0))
      err(`Pole "${f.id}": tolerance musí byť nezáporné číslo.`)
    if (f.kind === 'shape' && f.tolerance !== undefined) err(`Pole "${f.id}": shape nepodporuje tolerance.`)
  })
  return fields as ShortField[]
}

function validateQuestion(q: Rec, err: (m: string) => void, vopts: ValidateOptions): q is Rec & Question {
  const type = q.type
  if (typeof type !== 'string' || !(QUESTION_TYPES as readonly string[]).includes(type)) {
    err(`Nepodporovaný type "${String(type)}".`)
    return false
  }
  if (!isNonEmptyString(q.topic) || !/^[a-z][a-z0-9_]*$/.test(q.topic))
    err('topic musí byť neprázdny identifikátor (a-z, 0-9, _).')
  if (!DIFFICULTIES.has(q.difficulty as string)) err(`Neplatná difficulty "${String(q.difficulty)}".`)
  if (!ORIGINS.has(q.origin as string)) err(`Neplatný origin "${String(q.origin)}".`)
  if (!isNonEmptyString(q.prompt)) err('Prázdny prompt.')
  if (!isNonEmptyString(q.explanation)) err('Prázdne explanation.')
  if (q.code !== undefined && typeof q.code !== 'string') err('code musí byť text.')
  if (q.table !== undefined) validateTable(q.table, err)

  if (CHOICE_TYPES.has(type)) {
    const opts = validateOptions(q.options, 'options', err)
    const correct = q.correctOptionIds
    if (!Array.isArray(correct) || correct.length === 0 || !correct.every((c) => typeof c === 'string')) {
      err('correctOptionIds musí byť neprázdne pole reťazcov.')
    } else {
      if (new Set(correct).size !== correct.length) err('correctOptionIds obsahuje duplicity.')
      if (opts) for (const c of correct) if (!opts.some((o) => o.id === c)) err(`Správna odpoveď "${c}" neexistuje v options.`)
      if (SINGLE_TYPES.has(type) && correct.length !== 1) err(`${type} musí mať práve 1 správnu odpoveď.`)
    }
    if (type === 'true_false' && Array.isArray(q.options) && q.options.length !== 2)
      err('true_false musí mať práve 2 možnosti.')
    if (q.instruction !== undefined && !INSTRUCTIONS.has(q.instruction as string))
      err(`Neplatná instruction "${String(q.instruction)}".`)
    if ((type === 'code_single' || type === 'code_multi') && !isNonEmptyString(q.code)) err(`${type} vyžaduje code.`)
    if (type === 'graph_multi') validateChart(q.chart, err, vopts)
  } else if (type === 'code_fill') {
    if (!isNonEmptyString(q.code)) err('code_fill vyžaduje code.')
    else validateBlanks(q.code, q.blanks, err)
  } else if (type === 'short_answer') {
    validateFields(q.fields, err)
  }
  return true
}

/**
 * Validates several files together, including cross-file ID uniqueness and week duplicates.
 * Files may be keyed with a folder prefix (e.g. "exam/week01.json", "general/week01.json"):
 * a week may appear once per folder (= per category bank), question IDs must be unique globally.
 */
export function validateAll(files: Record<string, unknown>, opts: ValidateOptions = {}): {
  banks: { file: string; bank: WeekBank }[]
  issues: ValidationIssue[]
} {
  const banks: { file: string; bank: WeekBank }[] = []
  const issues: ValidationIssue[] = []
  const globalIds = new Map<string, string>()
  const weeks = new Map<string, string>()
  for (const [file, raw] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const res = validateWeekBank(raw, file, opts)
    issues.push(...res.issues)
    if (!res.bank) continue
    const bank = res.bank
    let ok = true
    const group = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : ''
    const weekKey = `${group}|${bank.week}`
    if (weeks.has(weekKey)) {
      issues.push({ file, message: `Week ${bank.week} je už definovaný v ${weeks.get(weekKey)}.` })
      ok = false
    }
    for (const q of bank.questions) {
      const other = globalIds.get(q.id)
      if (other) {
        issues.push({ file, questionId: q.id, message: `ID otázky už existuje v ${other}.` })
        ok = false
      }
    }
    if (!ok) continue
    weeks.set(weekKey, file)
    for (const q of bank.questions) globalIds.set(q.id, file)
    banks.push({ file, bank })
  }
  return { banks, issues }
}
