import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { describe, expect, it } from 'vitest'
import { App } from '../app/App'
import { RichText } from '../components/notes/RichText'
import notes1 from '../data/notes/week01.json'
import notes2 from '../data/notes/week02.json'
import notes3 from '../data/notes/week03.json'
import { validateNotes } from '../data/validateNotes'
import { buildSearchIndex, flattenSections, searchNotes } from '../lib/notesIndex'
import { NOTES_KEY, parseNotesState, readWeekNotesState } from '../lib/notesStorage'
import type { NotesBlock, NotesSection, StudyNotes } from '../types/notes'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const ALL = { 'week01.json': notes1, 'week02.json': notes2, 'week03.json': notes3 }

function allBlocks(n: StudyNotes): NotesBlock[] {
  const walk = (ss: NotesSection[]): NotesBlock[] => ss.flatMap((s) => [...s.blocks, ...walk(s.sections ?? [])])
  return [...n.intro, ...walk(n.sections)]
}

describe('notes data contract', () => {
  it('all three notes files pass the contract (IDs, assets, table cell counts, PNG data URIs)', () => {
    for (const [file, raw] of Object.entries(ALL)) {
      const r = validateNotes(raw, file)
      expect(r.issues, file).toEqual([])
      expect(r.notes).not.toBeNull()
    }
  })

  it('every figure has an asset; 14 images in total (4/5/5); every asset is used', () => {
    const counts = Object.values(ALL).map((raw) => {
      const n = raw as unknown as StudyNotes
      const figures = allBlocks(n).filter((b) => b.type === 'figure')
      for (const f of figures) expect(n.assets[f.assetId]?.dataUri.startsWith('data:image/png;base64,')).toBe(true)
      expect(new Set(figures.map((f) => f.assetId))).toEqual(new Set(Object.keys(n.assets)))
      return figures.length
    })
    expect(counts).toEqual([4, 5, 5])
  })

  it('week 1 contains exactly 4 incorrect-vs-correct comparisons', () => {
    const cmp = allBlocks(notes1 as unknown as StudyNotes).filter((b) => b.type === 'comparison')
    expect(cmp).toHaveLength(4)
    for (const c of cmp) expect(c.cases.map((x) => x.tone).sort()).toEqual(['correct', 'incorrect'])
  })

  it('unknown block types, bad links, missing assets and wrong row lengths are reported', () => {
    const n = clone(notes1) as unknown as StudyNotes & Record<string, unknown>
    const s0 = n.sections[0]
    s0.blocks.push({ id: 'x-1', type: 'video', src: 'a.mp4' } as unknown as NotesBlock)
    s0.blocks.push({ id: 'x-2', type: 'paragraph', content: [{ type: 'link', href: 'javascript:alert(1)', content: [{ type: 'text', text: 'x' }] }] })
    s0.blocks.push({ id: 'x-3', type: 'figure', assetId: 'nope', alt: 'a', caption: [{ type: 'text', text: 'c' }] })
    s0.blocks.push({ id: 'x-4', type: 'table', headers: [[{ type: 'text', text: 'a' }], [{ type: 'text', text: 'b' }]], rows: [[[{ type: 'text', text: '1' }]]] })
    s0.blocks.push({ id: 'x-1', type: 'paragraph', content: [{ type: 'text', text: 'dup' }] })
    const msgs = validateNotes(n, 'x.json').issues.map((i) => i.message).join('\n')
    expect(msgs).toMatch(/Neznámy typ bloku "video"/)
    expect(msgs).toMatch(/Nepovolený odkaz: javascript:/)
    expect(msgs).toMatch(/Asset "nope" neexistuje/)
    expect(msgs).toMatch(/Riadok má 1 buniek, hlavička 2/)
    expect(msgs).toMatch(/Duplicitné ID "x-1"/)
  })
})

describe('RichText', () => {
  it('renders code, bold, italic, safe links; unsafe links become plain text', () => {
    const { container } = render(
      <p>
        <RichText
          nodes={[
            { type: 'text', text: 'a  b → ≤ ' },
            { type: 'code', text: 'fit_transform' },
            { type: 'bold', content: [{ type: 'italic', content: [{ type: 'text', text: 'x²' }] }] },
            { type: 'link', href: 'https://scikit-learn.org', content: [{ type: 'text', text: 'docs' }] },
            { type: 'link', href: 'javascript:alert(1)', content: [{ type: 'text', text: 'evil' }] },
          ]}
        />
      </p>,
    )
    expect(container.querySelector('code')).toHaveTextContent('fit_transform')
    expect(container.querySelector('strong em')).toHaveTextContent('x²')
    expect(container.textContent).toContain('a  b → ≤ ')
    const links = container.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute('href', 'https://scikit-learn.org')
    expect(container.textContent).toContain('evil')
  })
})

describe('notes search + storage helpers', () => {
  it('search covers headings, code, tables and figure text, never base64', () => {
    const n = notes1 as unknown as StudyNotes
    const index = buildSearchIndex(n)
    expect(index.some((e) => /base64/.test(e.text))).toBe(false)
    expect(searchNotes(index, 'groupkfold').total).toBeGreaterThan(0)
    expect(searchNotes(index, 'VALIDACIA').total).toBeGreaterThan(0) // diacritics/case-insensitive
    expect(searchNotes(index, 'x').total).toBe(0) // min 2 chars
    const flat = flattenSections(n.sections)
    expect(flat.find((f) => f.section.id === 'w01-s03')?.ancestors).toEqual(['w01-s02'])
  })

  it('corrupted or foreign storage values fall back to an empty state', () => {
    expect(parseNotesState('{{{').weeks).toEqual({})
    expect(parseNotesState('{"v":2,"weeks":{}}').weeks).toEqual({})
    expect(parseNotesState('{"v":1,"weeks":{"1":{"read":"x","last":5}}}').weeks['1']).toEqual({ open: undefined, read: [], last: null })
    localStorage.setItem(NOTES_KEY, 'garbage')
    expect(readWeekNotesState(1)).toEqual({ read: [], last: null })
  })
})

const renderApp = (hash: string) => {
  window.location.hash = hash
  return render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

/** Expand/collapse button inside a section heading (TOC buttons share the same text). */
const sectionBtn = (name: RegExp) => within(screen.getByRole('heading', { level: 2, name })).getByRole('button')

describe('notes page', () => {
  it('renders intro, sections (first open), TOC, all block types and images', async () => {
    renderApp('#/week/1/notes')
    expect(await screen.findByRole('heading', { level: 1, name: 'Validácia a únik dát' })).toBeInTheDocument()
    const main = sectionBtn(/1\. Základy/)
    expect(main).toHaveAttribute('aria-expanded', 'true')
    expect(sectionBtn(/2\. Päť typov úniku/)).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(screen.getByRole('button', { name: /Rozbaliť všetko/ }))
    expect(screen.getAllByRole('img')).toHaveLength(4)
    expect(screen.getAllByText('Porovnanie postupov ·')).toHaveLength(4)
    expect(screen.getAllByRole('table').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ako čítať graf').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('navigation', { name: 'Obsah poznámok' }).length).toBeGreaterThan(0)
  })

  it('TOC click on a subsection opens it and its parent and remembers the state', async () => {
    renderApp('#/week/1/notes')
    await screen.findByRole('heading', { level: 1 })
    const toc = screen.getAllByRole('navigation', { name: 'Obsah poznámok' })[0]
    const sub = within(toc).getAllByRole('button')[2] // first subsection of section 2
    fireEvent.click(sub)
    expect(sectionBtn(/2\. Päť typov úniku/)).toHaveAttribute('aria-expanded', 'true')
    const stored = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    expect(stored.weeks['1'].open).toEqual(expect.arrayContaining(['w01-s02', 'w01-s03']))
    expect(stored.weeks['1'].last).toBe('w01-s02')
  })

  it('expand/collapse all, mark as read, self-check reveal (no stats change)', async () => {
    renderApp('#/week/1/notes')
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: /Rozbaliť všetko/ }))
    const sectionButtons = () => screen.getAllByRole('button').filter((b) => b.closest('h2, h3') && /^\d\./.test(b.textContent ?? ''))
    expect(sectionButtons().length).toBeGreaterThan(5)
    for (const b of sectionButtons()) expect(b).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Zbaliť všetko/ }))
    expect(sectionBtn(/1\. Základy/)).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(screen.getByRole('button', { name: /Rozbaliť všetko/ }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Označiť sekciu ako prečítanú' })[0])
    expect(screen.getAllByRole('button', { name: 'Prečítané' })[0]).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(localStorage.getItem(NOTES_KEY)!).weeks['1'].read).toEqual(['w01-s01'])

    const reveal = screen.getAllByRole('button', { name: 'Zobraziť odpoveď' })[0]
    fireEvent.click(reveal)
    expect(reveal).toHaveAttribute('aria-expanded', 'true')
    expect(localStorage.getItem('pokisi:v1:attempts')).toBeNull()
  })

  it('search result opens the collapsed section', async () => {
    renderApp('#/week/1/notes')
    await screen.findByRole('heading', { level: 1 })
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'TimeSeriesSplit' } })
    const results = await screen.findAllByRole('button', { name: /TimeSeriesSplit/ })
    const hit = results.find((b) => b.closest('[role="search"]'))!
    fireEvent.click(hit)
    expect(sectionBtn(/4\. Krok 3/)).toHaveAttribute('aria-expanded', 'true')
  })

  it('image opens in a modal and Escape closes it', async () => {
    renderApp('#/week/1/notes')
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: /Rozbaliť všetko/ }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Zväčšiť obrázok/ })[0])
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: /Zavrieť/ })).toHaveFocus()
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('deep link ?s= opens the requested section', async () => {
    renderApp('#/week/2/notes?s=' + (notes2 as unknown as StudyNotes).sections[2].id)
    await screen.findByRole('heading', { level: 1 })
    const title = (notes2 as unknown as StudyNotes).sections[2].title
    expect(sectionBtn(new RegExp(title.slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toHaveAttribute('aria-expanded', 'true')
    expect(sectionBtn(/^1\./)).toHaveAttribute('aria-expanded', 'true') // default first section stays open
  })
})

describe('week overview and pools', () => {
  it('week page shows notes + three separate categories with counts', async () => {
    renderApp('#/week/1')
    expect(screen.getByRole('heading', { name: 'Poznámky / Study Notes' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'General Knowledge' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Exam Practice' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'All Questions' })).toBeInTheDocument()
    expect(await screen.findByText(/sekcií · prečítané/)).toBeInTheDocument()
  })

  it('exam pool starts a session with exam questions only and returns to the pool', () => {
    renderApp('#/week/1/practice/exam')
    expect(screen.getByRole('heading', { name: 'Exam Practice · Week 1' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Začať simuláciu/ }))
    const active = JSON.parse(localStorage.getItem('pokisi:v1:active')!).data
    expect(active.source).toEqual({ kind: 'week', weekId: '1', pool: 'exam' })
    expect(active.order.every((id: string) => /^w01-\d{3}$/.test(id))).toBe(true)
  })

  it('General Knowledge pool contains only that week GK questions', () => {
    window.location.hash = ''
    renderApp('#/week/2/practice/general')
    expect(screen.getByRole('heading', { name: 'General Knowledge · Week 2' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Začať tréning/ }))
    const active = JSON.parse(localStorage.getItem('pokisi:v1:active')!).data
    expect(active.source).toEqual({ kind: 'week', weekId: '2', pool: 'general' })
    expect(active.order.length).toBeGreaterThan(0)
    expect(active.order.every((id: string) => /^w02-gk-\d{3}$/.test(id))).toBe(true)
  })

  it('old bookmarks on original question IDs keep working', () => {
    localStorage.setItem('pokisi:v1:saved', JSON.stringify({ v: 1, data: { 'w01-001': 1, 'w03-010': 2 } }))
    renderApp('#/saved')
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(2)
    expect(JSON.parse(localStorage.getItem('pokisi:v1:saved')!).data).toEqual({ 'w01-001': 1, 'w03-010': 2 })
  })
})
