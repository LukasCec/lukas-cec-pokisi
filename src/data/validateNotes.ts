// Runtime validation of study notes files (contract study-notes v1, see src/types/notes.ts).
// Strict: unknown block / inline types, unknown fields, duplicate IDs, missing assets and
// table rows with a wrong number of cells are reported, never silently dropped.
// IMPORTANT: no runtime imports, so scripts/validate-notes.mjs can load it via type stripping.
import type { StudyNotes } from '../types/notes.ts'

export interface NotesIssue {
  file: string
  path: string
  message: string
}

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

const CALLOUT_TONES = new Set(['warning', 'result', 'example', 'tip'])
const CASE_TONES = new Set(['incorrect', 'correct'])
const ASSET_ORIGINS = new Set(['illustration', 'synthetic', 'user_experiment', 'computed'])
const BLOCK_FIELDS: Record<string, { required: string[]; optional?: string[] }> = {
  paragraph: { required: ['content'] },
  callout: { required: ['tone', 'content'] },
  code: { required: ['language', 'code', 'context'] },
  table: { required: ['headers', 'rows'] },
  figure: { required: ['assetId', 'alt', 'caption'], optional: ['interpretation'] },
  comparison: { required: ['title', 'language', 'sharedCode', 'cases'] },
  workedExample: { required: ['title', 'problem', 'steps', 'answer'] },
  selfCheck: { required: ['title', 'items'] },
}
export const NOTES_BLOCK_TYPES = Object.keys(BLOCK_FIELDS)
const PNG_DATA_URI = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/

/** http(s) only – used both by the validator and by the link renderer. */
export function isSafeHref(href: string): boolean {
  try {
    const u = new URL(href)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

export interface NotesValidation {
  /** Null only when the file is structurally unusable. */
  notes: StudyNotes | null
  issues: NotesIssue[]
  stats: { sections: number; blocks: Record<string, number>; figures: number; assets: number }
}

export function validateNotes(raw: unknown, file: string): NotesValidation {
  const issues: NotesIssue[] = []
  const push = (path: string, message: string) => issues.push({ file, path, message })
  const ids = new Map<string, string>()
  const blocks: Record<string, number> = {}
  const usedAssets = new Set<string>()
  let sections = 0
  let figures = 0
  const stats = () => ({ sections, blocks, figures, assets: isRec(raw) && isRec(raw.assets) ? Object.keys(raw.assets).length : 0 })

  const claimId = (id: unknown, path: string) => {
    if (!isNonEmpty(id)) return push(path, 'Chýba "id".')
    const other = ids.get(id)
    if (other) push(path, `Duplicitné ID "${id}" (už použité v ${other}).`)
    else ids.set(id, path)
  }
  const noExtra = (o: Rec, allowed: string[], path: string) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) push(path, `Neznáme pole "${k}".`)
  }

  const richText = (v: unknown, path: string, allowEmpty = false) => {
    if (!Array.isArray(v)) return push(path, 'RichText musí byť pole inline uzlov.')
    if (!allowEmpty && v.length === 0) push(path, 'RichText je prázdny.')
    v.forEach((n, i) => {
      const p = `${path}[${i}]`
      if (!isRec(n)) return push(p, 'Inline uzol nie je objekt.')
      switch (n.type) {
        case 'text':
        case 'code':
          if (!isStr(n.text)) push(p, `"${n.type}" musí mať text.`)
          noExtra(n, ['type', 'text'], p)
          break
        case 'bold':
        case 'italic':
          richText(n.content, `${p}.content`)
          noExtra(n, ['type', 'content'], p)
          break
        case 'link':
          if (!isStr(n.href) || !isSafeHref(n.href)) push(p, `Nepovolený odkaz: ${String(n.href)}`)
          richText(n.content, `${p}.content`)
          noExtra(n, ['type', 'href', 'content'], p)
          break
        default:
          push(p, `Neznámy inline typ "${String(n.type)}".`)
      }
    })
  }

  const block = (b: unknown, path: string) => {
    if (!isRec(b)) return push(path, 'Blok nie je objekt.')
    claimId(b.id, path)
    const type = String(b.type)
    const spec = BLOCK_FIELDS[type]
    if (!spec) return push(path, `Neznámy typ bloku "${type}".`)
    blocks[type] = (blocks[type] ?? 0) + 1
    for (const f of spec.required) if (!(f in b)) push(path, `Blok ${type}: chýba "${f}".`)
    noExtra(b, ['id', 'type', ...spec.required, ...(spec.optional ?? [])], path)
    switch (type) {
      case 'paragraph':
        richText(b.content, `${path}.content`)
        break
      case 'callout':
        if (!CALLOUT_TONES.has(String(b.tone))) push(path, `Neznámy tone "${String(b.tone)}".`)
        richText(b.content, `${path}.content`)
        break
      case 'code':
        if (!isNonEmpty(b.code)) push(path, 'Prázdny kód.')
        if (!isStr(b.language) || !isStr(b.context)) push(path, 'language a context musia byť text.')
        break
      case 'table': {
        if (!Array.isArray(b.headers) || b.headers.length === 0) {
          push(path, 'Tabuľka musí mať hlavičku.')
          break
        }
        b.headers.forEach((c, i) => richText(c, `${path}.headers[${i}]`, true))
        if (!Array.isArray(b.rows)) {
          push(path, 'rows musí byť pole.')
          break
        }
        const n = b.headers.length
        b.rows.forEach((r, ri) => {
          if (!Array.isArray(r)) return push(`${path}.rows[${ri}]`, 'Riadok nie je pole.')
          if (r.length !== n) push(`${path}.rows[${ri}]`, `Riadok má ${r.length} buniek, hlavička ${n}.`)
          r.forEach((c, ci) => richText(c, `${path}.rows[${ri}][${ci}]`, true))
        })
        break
      }
      case 'figure':
        figures++
        if (!isNonEmpty(b.assetId)) push(path, 'Chýba assetId.')
        else {
          usedAssets.add(b.assetId)
          if (!isRec(raw) || !isRec(raw.assets) || !(b.assetId in raw.assets)) push(path, `Asset "${b.assetId}" neexistuje.`)
        }
        if (!isNonEmpty(b.alt)) push(path, 'Chýba alt text.')
        richText(b.caption, `${path}.caption`)
        if (b.interpretation !== undefined) richText(b.interpretation, `${path}.interpretation`)
        break
      case 'comparison':
        if (!isNonEmpty(b.title)) push(path, 'Chýba title.')
        if (!isStr(b.sharedCode) || !isStr(b.language)) push(path, 'sharedCode a language musia byť text.')
        if (!Array.isArray(b.cases) || b.cases.length < 2) push(path, 'Porovnanie potrebuje aspoň 2 prípady.')
        else
          b.cases.forEach((c, i) => {
            const p = `${path}.cases[${i}]`
            if (!isRec(c)) return push(p, 'Prípad nie je objekt.')
            noExtra(c, ['label', 'tone', 'code', 'explanation'], p)
            if (!isNonEmpty(c.label) || !isNonEmpty(c.code)) push(p, 'Chýba label alebo code.')
            if (!CASE_TONES.has(String(c.tone))) push(p, `Neznámy tone "${String(c.tone)}".`)
            richText(c.explanation, `${p}.explanation`)
          })
        break
      case 'workedExample':
        if (!isNonEmpty(b.title)) push(path, 'Chýba title.')
        richText(b.problem, `${path}.problem`)
        if (!Array.isArray(b.steps) || b.steps.length === 0) push(path, 'Chýbajú kroky riešenia.')
        else b.steps.forEach((s, i) => richText(s, `${path}.steps[${i}]`))
        richText(b.answer, `${path}.answer`)
        break
      case 'selfCheck':
        if (!isNonEmpty(b.title)) push(path, 'Chýba title.')
        if (!Array.isArray(b.items) || b.items.length === 0) push(path, 'selfCheck nemá položky.')
        else
          b.items.forEach((it, i) => {
            const p = `${path}.items[${i}]`
            if (!isRec(it)) return push(p, 'Položka nie je objekt.')
            claimId(it.id, p)
            noExtra(it, ['id', 'question', 'answer'], p)
            richText(it.question, `${p}.question`)
            richText(it.answer, `${p}.answer`)
          })
        break
    }
  }

  const section = (s: unknown, path: string) => {
    if (!isRec(s)) return push(path, 'Sekcia nie je objekt.')
    sections++
    claimId(s.id, path)
    noExtra(s, ['id', 'title', 'blocks', 'sections'], path)
    if (!isNonEmpty(s.title)) push(path, 'Sekcia nemá title.')
    if (!Array.isArray(s.blocks)) push(path, 'blocks musí byť pole.')
    else s.blocks.forEach((b, i) => block(b, `${path}.blocks[${i}]`))
    if (s.sections !== undefined && !Array.isArray(s.sections)) push(path, 'sections musí byť pole.')
    else if (Array.isArray(s.sections)) s.sections.forEach((c, i) => section(c, `${path}.sections[${i}]`))
  }

  if (!isRec(raw)) {
    push('$', 'Koreň súboru musí byť objekt.')
    return { notes: null, issues, stats: stats() }
  }
  noExtra(raw, ['schemaVersion', 'week', 'title', 'language', 'sources', 'intro', 'sections', 'assets'], '$')
  if (raw.schemaVersion !== 1) push('$.schemaVersion', `Nepodporovaná schemaVersion ${String(raw.schemaVersion)}.`)
  if (!Number.isInteger(raw.week) || (raw.week as number) < 1) push('$.week', 'week musí byť kladné celé číslo.')
  if (!isNonEmpty(raw.title)) push('$.title', 'Chýba title.')
  if (!isNonEmpty(raw.language)) push('$.language', 'Chýba language.')
  if (!Array.isArray(raw.sources)) push('$.sources', 'sources musí byť pole.')
  else
    raw.sources.forEach((s, i) => {
      if (!isRec(s) || !isNonEmpty(s.title) || !isStr(s.url) || !isSafeHref(s.url)) push(`$.sources[${i}]`, 'Zdroj musí mať title a http(s) url.')
    })
  if (!isRec(raw.assets)) push('$.assets', 'assets musí byť objekt.')
  else
    for (const [id, a] of Object.entries(raw.assets)) {
      const p = `$.assets.${id}`
      if (!isRec(a)) {
        push(p, 'Asset nie je objekt.')
        continue
      }
      noExtra(a, ['mediaType', 'dataUri', 'width', 'height', 'origin', 'description'], p)
      if (a.mediaType !== 'image/png') push(p, `Nepodporovaný mediaType ${String(a.mediaType)}.`)
      if (!isStr(a.dataUri) || !PNG_DATA_URI.test(a.dataUri)) push(p, 'dataUri nie je platný PNG data URI.')
      if (!Number.isInteger(a.width) || !Number.isInteger(a.height) || (a.width as number) <= 0 || (a.height as number) <= 0)
        push(p, 'width/height musia byť kladné celé čísla.')
      if (!ASSET_ORIGINS.has(String(a.origin))) push(p, `Neznámy origin ${String(a.origin)}.`)
      if (!isNonEmpty(a.description)) push(p, 'Chýba description.')
    }
  if (!Array.isArray(raw.intro)) push('$.intro', 'intro musí byť pole blokov.')
  else raw.intro.forEach((b, i) => block(b, `$.intro[${i}]`))
  if (!Array.isArray(raw.sections) || raw.sections.length === 0) push('$.sections', 'sections musí byť neprázdne pole.')
  else raw.sections.forEach((s, i) => section(s, `$.sections[${i}]`))
  if (isRec(raw.assets))
    for (const id of Object.keys(raw.assets)) if (!usedAssets.has(id)) push(`$.assets.${id}`, 'Asset nie je použitý v žiadnom bloku.')

  // Structural problems make the file unusable; content problems are reported, and the
  // renderer shows a visible warning for anything it cannot render (nothing disappears silently).
  const usable = Array.isArray(raw.intro) && Array.isArray(raw.sections) && isRec(raw.assets)
  return { notes: usable ? (raw as unknown as StudyNotes) : null, issues, stats: stats() }
}
