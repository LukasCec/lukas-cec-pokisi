// Section tree helpers + local full-text search over one week's notes.
// The search covers headings, text, code, tables, figure alt/caption/interpretation,
// comparisons, worked examples and self-checks – never the base64 asset data.
import type { NotesBlock, NotesSection, RichText, StudyNotes } from '../types/notes'

export interface FlatSection {
  section: NotesSection
  depth: number
  /** Ancestor section IDs, outermost first. */
  ancestors: string[]
  /** Titles from the top-level section down to this one. */
  path: string[]
}

export function flattenSections(sections: readonly NotesSection[], depth = 0, ancestors: string[] = [], path: string[] = []): FlatSection[] {
  const out: FlatSection[] = []
  for (const s of sections) {
    out.push({ section: s, depth, ancestors, path: [...path, s.title] })
    out.push(...flattenSections(s.sections ?? [], depth + 1, [...ancestors, s.id], [...path, s.title]))
  }
  return out
}

function rt(nodes: RichText): string {
  let out = ''
  for (const n of nodes) out += n.type === 'text' || n.type === 'code' ? n.text : rt(n.content)
  return out
}

/** Searchable plain text of one block. */
export function blockText(b: NotesBlock, assetDescription?: (id: string) => string | undefined): string {
  switch (b.type) {
    case 'paragraph':
    case 'callout':
      return rt(b.content)
    case 'code':
      return `${b.context}\n${b.code}`
    case 'table':
      return [b.headers.map(rt).join(' | '), ...b.rows.map((r) => r.map(rt).join(' | '))].join('\n')
    case 'figure':
      return [b.alt, rt(b.caption), b.interpretation ? rt(b.interpretation) : '', assetDescription?.(b.assetId) ?? ''].join('\n')
    case 'comparison':
      return [b.title, b.sharedCode, ...b.cases.flatMap((c) => [c.label, c.code, rt(c.explanation)])].join('\n')
    case 'workedExample':
      return [b.title, rt(b.problem), ...b.steps.map(rt), rt(b.answer)].join('\n')
    case 'selfCheck':
      return [b.title, ...b.items.flatMap((i) => [rt(i.question), rt(i.answer)])].join('\n')
    default:
      return ''
  }
}

/** Lowercase, strip diacritics. Keeps string length for precomposed Slovak letters. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export interface SearchEntry {
  sectionId: string
  /** null = the section heading itself. */
  blockId: string | null
  path: string[]
  kind: NotesBlock['type'] | 'heading'
  text: string
  norm: string
}

export function buildSearchIndex(notes: StudyNotes): SearchEntry[] {
  const entries: SearchEntry[] = []
  const desc = (id: string) => notes.assets[id]?.description
  const firstId = notes.sections[0]?.id
  const add = (sectionId: string, blockId: string | null, path: string[], kind: SearchEntry['kind'], text: string) => {
    const clean = text.normalize('NFC')
    entries.push({ sectionId, blockId, path, kind, text: clean, norm: normalize(clean) })
  }
  if (firstId) for (const b of notes.intro) add(firstId, b.id, ['Úvod'], b.type, blockText(b, desc))
  for (const f of flattenSections(notes.sections)) {
    add(f.section.id, null, f.path, 'heading', f.section.title)
    for (const b of f.section.blocks) add(f.section.id, b.id, f.path, b.type, blockText(b, desc))
  }
  return entries
}

export interface SearchHit {
  entry: SearchEntry
  /** Snippet split around the match: [before, match, after]. */
  snippet: [string, string, string]
}

export function searchNotes(index: readonly SearchEntry[], query: string, limit = 30): { hits: SearchHit[]; total: number } {
  const q = normalize(query.trim())
  if (q.length < 2) return { hits: [], total: 0 }
  const hits: SearchHit[] = []
  let total = 0
  for (const e of index) {
    const at = e.norm.indexOf(q)
    if (at < 0) continue
    total++
    if (hits.length >= limit) continue
    const flat = e.text.replace(/\s+/g, ' ')
    const flatNorm = normalize(flat)
    const i = flatNorm.indexOf(q)
    const start = Math.max(0, i - 60)
    const end = Math.min(flat.length, i + q.length + 80)
    hits.push({
      entry: e,
      snippet: [(start > 0 ? '…' : '') + flat.slice(start, i), flat.slice(i, i + q.length), flat.slice(i + q.length, end) + (end < flat.length ? '…' : '')],
    })
  }
  return { hits, total }
}
