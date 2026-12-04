// Versioned, defensive localStorage access. Never throws.
import type { Answer, AttemptRecord } from '../types/attempt'
import type { ActiveSession, Settings } from '../types/session'

export const STORAGE_VERSION = 1
export const KEYS = {
  saved: 'pokisi:v1:saved',
  attempts: 'pokisi:v1:attempts',
  active: 'pokisi:v1:active',
  settings: 'pokisi:v1:settings',
} as const
export type SliceKey = keyof typeof KEYS

export type SavedMap = Record<string, number>

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  shuffleQuestions: true,
  shuffleOptions: true,
  scoringMode: 'strict',
  wrapCode: false,
  testSize: 20,
  timerEnabled: false,
  timerMinutes: 30,
}

export interface ReadResult<T> {
  value: T
  /** Human-readable problem (corrupt data, storage blocked, …) or null. */
  problem: string | null
}

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function readEnvelope(key: string): { data: unknown; problem: string | null; present: boolean } {
  const ls = storage()
  if (!ls) return { data: undefined, problem: 'localStorage nie je dostupný (blokovaný prehliadačom).', present: false }
  let raw: string | null
  try {
    raw = ls.getItem(key)
  } catch {
    return { data: undefined, problem: 'Prístup k localStorage bol zamietnutý (SecurityError).', present: false }
  }
  if (raw === null) return { data: undefined, problem: null, present: false }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRec(parsed) || parsed.v !== STORAGE_VERSION) {
      return { data: undefined, problem: `Údaje v "${key}" majú neznámu verziu alebo formát.`, present: true }
    }
    return { data: parsed.data, problem: null, present: true }
  } catch {
    return { data: undefined, problem: `Údaje v "${key}" sú poškodené (neplatný JSON).`, present: true }
  }
}

export function writeSlice(key: SliceKey, data: unknown): string | null {
  const ls = storage()
  if (!ls) return 'localStorage nie je dostupný – pokrok sa neukladá.'
  try {
    if (data === null || data === undefined) ls.removeItem(KEYS[key])
    else ls.setItem(KEYS[key], JSON.stringify({ v: STORAGE_VERSION, data }))
    return null
  } catch (e) {
    const name = e instanceof DOMException ? e.name : ''
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED')
      return 'Úložisko prehliadača je plné (QuotaExceededError) – posledná zmena sa neuložila.'
    if (name === 'SecurityError') return 'Ukladanie bolo zablokované (SecurityError).'
    return 'Uloženie do localStorage zlyhalo.'
  }
}

// ---------- slice parsers (also used for import/storage events) ----------

export function parseSaved(data: unknown): ReadResult<SavedMap> {
  if (data === undefined) return { value: {}, problem: null }
  if (!isRec(data)) return { value: {}, problem: 'Uložené otázky mali neplatný formát.' }
  const out: SavedMap = {}
  let bad = 0
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
    else bad++
  }
  return { value: out, problem: bad ? `${bad} uložených položiek bolo neplatných a bolo vynechaných.` : null }
}

function isAnswer(v: unknown): v is Answer {
  if (!isRec(v)) return false
  if (v.kind === 'choice') return Array.isArray(v.selected) && v.selected.every((s) => typeof s === 'string')
  if (v.kind === 'fill' || v.kind === 'short')
    return isRec(v.values) && Object.values(v.values).every((s) => typeof s === 'string')
  return false
}

const STATUSES = new Set(['correct', 'partial', 'incorrect', 'unanswered'])

function isAttempt(v: unknown): v is AttemptRecord {
  return (
    isRec(v) &&
    typeof v.attemptId === 'string' &&
    typeof v.questionId === 'string' &&
    typeof v.sessionId === 'string' &&
    (v.mode === 'practice' || v.mode === 'test' || v.mode === 'single') &&
    isAnswer(v.answer) &&
    typeof v.score === 'number' &&
    v.score >= 0 &&
    v.score <= 1 &&
    typeof v.fullyCorrect === 'boolean' &&
    STATUSES.has(v.status as string) &&
    typeof v.answeredAt === 'number' &&
    (v.scoringMode === 'strict' || v.scoringMode === 'partial')
  )
}

export function parseAttempts(data: unknown): ReadResult<AttemptRecord[]> {
  if (data === undefined) return { value: [], problem: null }
  if (!Array.isArray(data)) return { value: [], problem: 'História odpovedí mala neplatný formát.' }
  const seen = new Set<string>()
  const out: AttemptRecord[] = []
  let bad = 0
  for (const a of data) {
    if (!isAttempt(a)) {
      bad++
      continue
    }
    if (seen.has(a.attemptId)) continue
    seen.add(a.attemptId)
    out.push(a)
  }
  return { value: out, problem: bad ? `${bad} záznamov histórie bolo neplatných a bolo vynechaných.` : null }
}

export function parseSettings(data: unknown): ReadResult<Settings> {
  if (data === undefined) return { value: { ...DEFAULT_SETTINGS }, problem: null }
  if (!isRec(data)) return { value: { ...DEFAULT_SETTINGS }, problem: 'Nastavenia boli poškodené – použité predvolené.' }
  const d = DEFAULT_SETTINGS
  const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def)
  const int = (v: unknown, def: number, min: number, max: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : def
  return {
    value: {
      theme: data.theme === 'light' || data.theme === 'dark' || data.theme === 'system' ? data.theme : d.theme,
      shuffleQuestions: bool(data.shuffleQuestions, d.shuffleQuestions),
      shuffleOptions: bool(data.shuffleOptions, d.shuffleOptions),
      scoringMode: data.scoringMode === 'partial' || data.scoringMode === 'strict' ? data.scoringMode : d.scoringMode,
      wrapCode: bool(data.wrapCode, d.wrapCode),
      testSize: int(data.testSize, d.testSize, 1, 500),
      timerEnabled: bool(data.timerEnabled, d.timerEnabled),
      timerMinutes: int(data.timerMinutes, d.timerMinutes, 1, 600),
    },
    problem: null,
  }
}

const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

export function parseActive(data: unknown, knownIds: (id: string) => boolean): ReadResult<ActiveSession | null> {
  if (data === undefined || data === null) return { value: null, problem: null }
  const bad = { value: null, problem: 'Rozpracovaný pokus bol poškodený a nedal sa obnoviť.' }
  if (!isRec(data)) return bad
  const s = data as Rec
  if (
    typeof s.id !== 'string' ||
    (s.mode !== 'practice' && s.mode !== 'test') ||
    !isRec(s.source) ||
    !isStrArr(s.order) ||
    typeof s.currentIndex !== 'number' ||
    !isRec(s.drafts) ||
    !isRec(s.evaluated) ||
    !isRec(s.optionOrder) ||
    !isRec(s.blankOptionOrder) ||
    !isRec(s.filters) ||
    typeof s.seed !== 'number' ||
    typeof s.startedAt !== 'number' ||
    !(s.deadline === null || typeof s.deadline === 'number') ||
    !(s.submittedAt === null || typeof s.submittedAt === 'number')
  )
    return bad
  const session = s as unknown as ActiveSession
  const order = session.order.filter(knownIds)
  if (order.length === 0) return { value: null, problem: 'Rozpracovaný pokus obsahoval iba otázky, ktoré už v banke nie sú.' }
  const drafts: Record<string, Answer> = {}
  for (const [k, v] of Object.entries(session.drafts)) if (isAnswer(v)) drafts[k] = v
  const fixed: ActiveSession = {
    ...session,
    label: typeof session.label === 'string' ? session.label : 'Pokus',
    order,
    drafts,
    tries: isRec(session.tries) ? session.tries : {},
    flags: isStrArr(session.flags) ? session.flags.filter(knownIds) : [],
    shuffle: typeof session.shuffle === 'boolean' ? session.shuffle : true,
    scoringMode: session.scoringMode === 'partial' ? 'partial' : 'strict',
    forcedRepeats: typeof session.forcedRepeats === 'number' ? session.forcedRepeats : 0,
    currentIndex: Math.min(Math.max(0, Math.floor(session.currentIndex)), order.length - 1),
  }
  const dropped = session.order.length - order.length
  return {
    value: fixed,
    problem: dropped ? `${dropped} otázok z rozpracovaného pokusu už v banke nie je – boli vynechané.` : null,
  }
}

export function readSlice<T>(key: SliceKey, parse: (d: unknown) => ReadResult<T>): ReadResult<T> {
  const env = readEnvelope(KEYS[key])
  const parsed = parse(env.data)
  return { value: parsed.value, problem: env.problem ?? parsed.problem }
}

// ---------- backup ----------

export interface Backup {
  app: 'pokisi-study-lab'
  version: number
  exportedAt: string
  saved: SavedMap
  attempts: AttemptRecord[]
  settings: Settings
}

export function parseBackup(text: string): { backup: Backup | null; error: string | null } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { backup: null, error: 'Súbor nie je platný JSON.' }
  }
  if (!isRec(raw) || raw.app !== 'pokisi-study-lab') return { backup: null, error: 'Súbor nie je záloha POK-ISI Study Lab.' }
  if (raw.version !== STORAGE_VERSION) return { backup: null, error: `Nepodporovaná verzia zálohy: ${String(raw.version)}.` }
  const saved = parseSaved(raw.saved)
  const attempts = parseAttempts(raw.attempts)
  const settings = parseSettings(raw.settings)
  return {
    backup: {
      app: 'pokisi-study-lab',
      version: STORAGE_VERSION,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
      saved: saved.value,
      attempts: attempts.value,
      settings: settings.value,
    },
    error: null,
  }
}
