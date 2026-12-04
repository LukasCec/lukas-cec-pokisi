// Parsing of hand-typed answers for short_answer fields. Pure functions.

export type Parsed<T> = { status: 'empty' } | { status: 'invalid'; reason: string } | { status: 'ok'; value: T }

const INT_RE = /^[+-]?\d+$/
const NUM_RE = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/

/** Strict integer: "8abc", "1.5", "1e3" and "" are rejected (no parseInt leniency). */
export function parseInteger(raw: string): Parsed<number> {
  const s = raw.trim()
  if (s === '') return { status: 'empty' }
  if (!INT_RE.test(s)) return { status: 'invalid', reason: 'Zadaj celé číslo (napr. 42).' }
  const v = Number(s)
  if (!Number.isSafeInteger(v)) return { status: 'invalid', reason: 'Číslo je mimo rozsahu.' }
  return { status: 'ok', value: v }
}

/** Decimal number; accepts decimal point or comma. Rejects NaN/Infinity and garbage. */
export function parseNumber(raw: string): Parsed<number> {
  const s = raw.trim()
  if (s === '') return { status: 'empty' }
  if (!NUM_RE.test(s)) return { status: 'invalid', reason: 'Zadaj číslo, napr. 0.75 alebo 0,75.' }
  const v = Number(s.replace(',', '.'))
  if (!Number.isFinite(v)) return { status: 'invalid', reason: 'Číslo musí byť konečné.' }
  return { status: 'ok', value: v }
}

/**
 * Shape like NumPy/Pandas: "(83, 10)", "83,10", "[83,10]" → [83,10];
 * "(83,)", "83", "[83]" → [83]. "(83,1)" stays [83,1].
 */
export function parseShape(raw: string): Parsed<number[]> {
  let s = raw.trim()
  if (s === '') return { status: 'empty' }
  const invalid = { status: 'invalid', reason: 'Zadaj tvar, napr. (83, 10) alebo (83,).' } as const
  const open = s[0]
  if (open === '(' || open === '[') {
    const close = open === '(' ? ')' : ']'
    if (s[s.length - 1] !== close) return invalid
    s = s.slice(1, -1).trim()
  } else if (/[()[\]]/.test(s)) {
    return invalid
  }
  if (s === '') return invalid
  const parts = s.split(',').map((p) => p.trim())
  // One trailing comma is allowed: "(83,)" — a 1-D tuple.
  if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop()
  if (parts.some((p) => !/^\d+$/.test(p))) return invalid
  const dims = parts.map(Number)
  if (dims.some((d) => !Number.isSafeInteger(d))) return invalid
  return { status: 'ok', value: dims }
}

export function shapesEqual(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((d, i) => d === b[i])
}

export function formatShape(dims: readonly number[]): string {
  return dims.length === 1 ? `(${dims[0]},)` : `(${dims.join(', ')})`
}

export const DEFAULT_TOLERANCE = 1e-6
