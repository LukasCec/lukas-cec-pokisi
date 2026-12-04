import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  FileQuestion,
  ListTree,
  Search,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { NotesBlockRenderer, NotesContext } from '../components/notes/NotesBlockRenderer'
import { Button, buttonClass } from '../components/ui/Button'
import { Collapse } from '../components/ui/Collapse'
import { EmptyState, Panel, ProgressBar } from '../components/ui/Panel'
import { PoolTabs } from '../components/week/PoolTabs'
import { POOL_LABELS, getWeek, type WeekEntry } from '../data/registry'
import { useNotes } from '../hooks/useNotes'
import { buildSearchIndex, flattenSections, searchNotes, type FlatSection } from '../lib/notesIndex'
import { useWeekNotesState } from '../lib/notesStorage'
import type { NotesSection, StudyNotes } from '../types/notes'

const BLOCK_KIND_LABELS: Record<string, string> = {
  heading: 'Nadpis',
  paragraph: 'Text',
  callout: 'Poznámka',
  code: 'Kód',
  table: 'Tabuľka',
  figure: 'Obrázok',
  comparison: 'Porovnanie',
  workedExample: 'Riešený príklad',
  selfCheck: 'Samokontrola',
}

export const sectionAnchor = (id: string) => `notes-sec-${id}`
export const blockAnchor = (id: string) => `notes-blk-${id}`

interface SectionCtx {
  isOpen: (id: string) => boolean
  toggle: (id: string) => void
  isRead: (id: string) => boolean
  toggleRead: (id: string) => void
}

function SectionView({ section, depth, ctx }: { section: NotesSection; depth: number; ctx: SectionCtx }) {
  const open = ctx.isOpen(section.id)
  const bodyId = `${sectionAnchor(section.id)}-body`
  const read = ctx.isRead(section.id)
  const Heading = depth === 0 ? 'h2' : depth === 1 ? 'h3' : 'h4'
  const headingCls = depth === 0 ? 'text-lg sm:text-xl' : depth === 1 ? 'text-base sm:text-lg' : 'text-base'
  const body = (
    <div className="space-y-5 pt-4">
      {section.blocks.map((b) => (
        <div key={b.id} id={blockAnchor(b.id)} className="scroll-mt-24 rounded-xl">
          <NotesBlockRenderer block={b} />
        </div>
      ))}
      {(section.sections ?? []).map((s) => (
        <SectionView key={s.id} section={s} depth={depth + 1} ctx={ctx} />
      ))}
      {depth === 0 && (
        <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
          <Button variant={read ? 'secondary' : 'ghost'} aria-pressed={read} onClick={() => ctx.toggleRead(section.id)}>
            <Check aria-hidden className={`h-4 w-4 ${read ? 'text-green-600 dark:text-green-400' : ''}`} />
            {read ? 'Prečítané' : 'Označiť sekciu ako prečítanú'}
          </Button>
        </div>
      )}
    </div>
  )
  return (
    <section
      id={sectionAnchor(section.id)}
      data-notes-anchor={section.id}
      aria-labelledby={`${sectionAnchor(section.id)}-h`}
      className={
        depth === 0
          ? 'scroll-mt-20 rounded-2xl border border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4 dark:border-slate-800 dark:bg-slate-900'
          : 'scroll-mt-20 border-l-2 border-slate-200 pl-3 sm:pl-5 dark:border-slate-700'
      }
    >
      <Heading id={`${sectionAnchor(section.id)}-h`} className={`${headingCls} font-semibold tracking-tight`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => ctx.toggle(section.id)}
          className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          <span className="min-w-0 flex-1">{section.title}</span>
          {depth === 0 && read && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-950 dark:text-green-300">
              <Check aria-hidden className="h-3.5 w-3.5" /> prečítané
            </span>
          )}
        </button>
      </Heading>
      <Collapse open={open} id={bodyId}>
        <div className="pb-2">{body}</div>
      </Collapse>
    </section>
  )
}

function Toc({
  sections,
  activeId,
  isRead,
  onGo,
}: {
  sections: readonly NotesSection[]
  activeId: string | null
  isRead: (id: string) => boolean
  onGo: (id: string) => void
}) {
  const render = (list: readonly NotesSection[], depth: number): ReactNode => (
    <ul className={depth === 0 ? 'space-y-0.5' : 'mt-0.5 space-y-0.5 border-l border-slate-200 pl-2 dark:border-slate-700'}>
      {list.map((s) => {
        const active = s.id === activeId
        return (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onGo(s.id)}
              aria-current={active ? 'location' : undefined}
              className={`flex min-h-9 w-full items-start gap-1.5 rounded-md px-2 py-1.5 text-left text-sm leading-5 transition-colors ${
                active
                  ? 'bg-indigo-50 font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className="min-w-0 flex-1">{s.title}</span>
              {depth === 0 && isRead(s.id) && (
                <>
                  <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-green-600 dark:text-green-400" />
                  <span className="sr-only">(prečítané)</span>
                </>
              )}
            </button>
            {s.sections?.length > 0 && render(s.sections, depth + 1)}
          </li>
        )
      })}
    </ul>
  )
  return (
    <nav aria-label="Obsah poznámok">
      {render(sections, 0)}
    </nav>
  )
}

function NotesSearch({ notes, onGo }: { notes: StudyNotes; onGo: (sectionId: string, blockId: string | null) => void }) {
  const [query, setQuery] = useState('')
  const id = useId()
  const index = useMemo(() => buildSearchIndex(notes), [notes])
  const { hits, total } = useMemo(() => searchNotes(index, query), [index, query])
  const active = query.trim().length >= 2
  return (
    <div className="space-y-2" role="search">
      <label htmlFor={id} className="sr-only">
        Hľadať v poznámkach tohto týždňa
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          id={id}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQuery('')
          }}
          placeholder="Hľadať v poznámkach (text, kód, tabuľky, grafy)…"
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pr-10 pl-9 text-sm dark:border-slate-700 dark:bg-slate-900 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X aria-hidden className="h-4 w-4" />
            <span className="sr-only">Vymazať hľadanie</span>
          </button>
        )}
      </div>
      {active && (
        <div className="anim-reveal rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <p className="border-b border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400" aria-live="polite">
            {total === 0 ? 'Nič sa nenašlo.' : `Nájdené: ${total}${total > hits.length ? ` (zobrazených prvých ${hits.length})` : ''}`}
          </p>
          {hits.length > 0 && (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {hits.map((h, i) => (
                <li key={`${h.entry.sectionId}-${h.entry.blockId}-${i}`}>
                  <button
                    type="button"
                    onClick={() => onGo(h.entry.sectionId, h.entry.blockId)}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      <span className="mr-1 rounded bg-slate-100 px-1 font-semibold dark:bg-slate-800">{BLOCK_KIND_LABELS[h.entry.kind] ?? h.entry.kind}</span>
                      {h.entry.path.join(' › ')}
                    </span>
                    <span className="mt-0.5 block break-words text-slate-800 dark:text-slate-200">
                      {h.snippet[0]}
                      <mark className="rounded bg-amber-200 px-0.5 text-slate-900 dark:bg-amber-500/40 dark:text-amber-50">{h.snippet[1]}</mark>
                      {h.snippet[2]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function NotesView({ week, notes, issues }: { week: WeekEntry; notes: StudyNotes; issues: { path: string; message: string }[] }) {
  const { state: settingsState } = useStore()
  const { state, update, saveFailed } = useWeekNotesState(week.week)
  const [params] = useSearchParams()
  const flat = useMemo(() => flattenSections(notes.sections), [notes])
  const flatById = useMemo(() => new Map<string, FlatSection>(flat.map((f) => [f.section.id, f])), [flat])
  const firstId = notes.sections[0]?.id
  const openIds = useMemo(() => new Set(state.open ?? (firstId ? [firstId] : [])), [state.open, firstId])
  const readIds = useMemo(() => new Set(state.read), [state.read])
  const [activeId, setActiveId] = useState<string | null>(firstId ?? null)
  const [tocOpen, setTocOpen] = useState(false)
  const [scrollTarget, setScrollTarget] = useState<{ id: string; flash: boolean; n: number } | null>(null)
  const tocId = useId()

  const setOpen = useCallback(
    (fn: (open: Set<string>) => Set<string>, last?: string) =>
      update((s) => {
        const base = new Set(s.open ?? (firstId ? [firstId] : []))
        return { ...s, open: [...fn(base)], last: last ?? s.last }
      }),
    [update, firstId],
  )

  const reveal = useCallback(
    (sectionId: string, blockId: string | null = null) => {
      const f = flatById.get(sectionId)
      if (!f) return
      setOpen((open) => new Set([...open, ...f.ancestors, sectionId]), f.ancestors[0] ?? sectionId)
      setTocOpen(false)
      setScrollTarget({ id: blockId ? blockAnchor(blockId) : sectionAnchor(sectionId), flash: blockId !== null, n: Date.now() })
    },
    [flatById, setOpen],
  )

  // Scroll after the reveal render; repeat once the expand animation has settled.
  useEffect(() => {
    if (!scrollTarget) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const go = (smooth: boolean) => {
      const el = document.getElementById(scrollTarget.id)
      el?.scrollIntoView?.({ behavior: smooth && !reduced ? 'smooth' : 'auto', block: 'start' })
    }
    const raf = requestAnimationFrame(() => go(true))
    const t = window.setTimeout(() => {
      go(false)
      const el = document.getElementById(scrollTarget.id)
      if (scrollTarget.flash && el) {
        el.classList.remove('notes-flash')
        void el.offsetWidth
        el.classList.add('notes-flash')
      }
    }, 380)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(t)
    }
  }, [scrollTarget])

  // Deep link: /#/week/1/notes?s=<sectionId>
  const deepLinked = useRef(false)
  useEffect(() => {
    if (deepLinked.current) return
    deepLinked.current = true
    const s = params.get('s')
    if (s && flatById.has(s)) reveal(s)
  }, [params, flatById, reveal])

  // Highlight the section currently in view.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const visible = new Set<string>()
    const order = flat.map((f) => f.section.id)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.notesAnchor!
          if (e.isIntersecting) visible.add(id)
          else visible.delete(id)
        }
        // Deepest visible section wins (subsection over its parent).
        const vis = order.filter((id) => visible.has(id))
        if (vis.length) setActiveId(vis[vis.length - 1])
      },
      { rootMargin: '-80px 0px -55% 0px' },
    )
    document.querySelectorAll<HTMLElement>('[data-notes-anchor]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [flat])

  const ctx: SectionCtx = {
    isOpen: (id) => openIds.has(id),
    toggle: (id) =>
      setOpen(
        (open) => {
          const next = new Set(open)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        },
        openIds.has(id) ? undefined : (flatById.get(id)?.ancestors[0] ?? id),
      ),
    isRead: (id) => readIds.has(id),
    toggleRead: (id) => update((s) => ({ ...s, read: s.read.includes(id) ? s.read.filter((x) => x !== id) : [...s.read, id] })),
  }

  const total = notes.sections.length
  const readCount = notes.sections.filter((s) => readIds.has(s.id)).length
  const lastSection = state.last ? flatById.get(state.last) : undefined
  const toc = <Toc sections={notes.sections} activeId={activeId} isRead={ctx.isRead} onGo={(id) => reveal(id)} />

  return (
    <NotesContext.Provider value={{ assets: notes.assets, wrapCode: settingsState.settings.wrapCode }}>
      <div className="space-y-5">
        <Link to={`/week/${week.id}`} className={buttonClass('ghost', '-ml-3')}>
          <ArrowLeft aria-hidden className="h-4 w-4" /> Week {week.week}: {week.title}
        </Link>
        <PoolTabs weekId={week.id} current="notes" />

        <header className="space-y-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <BookOpenText aria-hidden className="h-4 w-4" /> Week {notes.week} · Poznámky / Study Notes
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{notes.title}</h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
            <span>{total} hlavných sekcií</span>
            <span>
              Prečítané <strong className="tabular-nums">{readCount}</strong> / {total}
            </span>
          </div>
          <ProgressBar value={(readCount / Math.max(1, total)) * 100} label="Prečítané sekcie" />
          {notes.sources.length > 0 && (
            <div className="text-sm">
              <span className="font-semibold">Oficiálne zdroje: </span>
              {notes.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && ' · '}
                  <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-0.5 text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300">
                    {s.title}
                    <ExternalLink aria-hidden className="h-3 w-3" />
                  </a>
                </span>
              ))}
            </div>
          )}
          {saveFailed && (
            <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
              Stav čítania sa nedá uložiť (úložisko prehliadača je vypnuté alebo plné) – platí len do zatvorenia stránky.
            </p>
          )}
          {issues.length > 0 && (
            <details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
              <summary className="cursor-pointer font-semibold">Dáta poznámok obsahujú {issues.length} problémov s kontraktom</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-xs">
                {issues.slice(0, 20).map((i, k) => (
                  <li key={k}>
                    {i.path}: {i.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </header>

        <div className="space-y-3">
          <NotesSearch notes={notes} onGo={reveal} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setOpen(() => new Set(flat.map((f) => f.section.id)))}>
              <ChevronsUpDown aria-hidden className="h-4 w-4" /> Rozbaliť všetko
            </Button>
            <Button onClick={() => setOpen(() => new Set())}>
              <ChevronsDownUp aria-hidden className="h-4 w-4" /> Zbaliť všetko
            </Button>
            {lastSection && lastSection.section.id !== firstId && (
              <Button variant="ghost" onClick={() => reveal(lastSection.section.id)}>
                <ArrowRight aria-hidden className="h-4 w-4" /> Pokračovať: <span className="max-w-56 truncate">{lastSection.section.title}</span>
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="min-w-0 space-y-5">
            <Panel className="!p-0 xl:hidden">
              <button
                type="button"
                aria-expanded={tocOpen}
                aria-controls={tocId}
                onClick={() => setTocOpen((v) => !v)}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl px-4 py-2 text-left font-semibold"
              >
                <ListTree aria-hidden className="h-5 w-5 text-slate-500" />
                <span className="flex-1">Obsah ({flat.length} sekcií)</span>
                <ChevronDown aria-hidden className={`h-5 w-5 transition-transform duration-300 ${tocOpen ? 'rotate-180' : ''}`} />
              </button>
              <Collapse open={tocOpen} id={tocId}>
                <div className="border-t border-slate-200 p-2 dark:border-slate-800">{toc}</div>
              </Collapse>
            </Panel>

            {notes.intro.length > 0 && (
              <section aria-label="Úvod" className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-6 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                {notes.intro.map((b) => (
                  <div key={b.id} id={blockAnchor(b.id)} className="scroll-mt-24 rounded-xl">
                    <NotesBlockRenderer block={b} />
                  </div>
                ))}
              </section>
            )}

            {notes.sections.map((s) => (
              <SectionView key={s.id} section={s} depth={0} ctx={ctx} />
            ))}

            <Panel className="space-y-3">
              <h2 className="text-lg font-semibold">Precvič si to</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">Po prečítaní si over porozumenie na otázkach tohto týždňa.</p>
              <div className="flex flex-wrap gap-2">
                <Link to={`/week/${week.id}/practice/general`} className={buttonClass('primary')}>
                  {POOL_LABELS.general} ({week.general.length}) <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
                <Link to={`/week/${week.id}/practice/exam`} className={buttonClass('primary')}>
                  {POOL_LABELS.exam} ({week.exam.length}) <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </div>
            </Panel>
          </div>

          <aside className="hidden xl:block">
            <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
              <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Obsah</p>
              {toc}
            </div>
          </aside>
        </div>
      </div>
    </NotesContext.Provider>
  )
}

/** Study notes of one week: /week/:weekId/notes */
export function WeekNotes() {
  const { weekId } = useParams()
  const week = getWeek(weekId)
  const load = useNotes(week?.hasNotes ? week.week : undefined)

  if (!week) {
    return (
      <EmptyState icon={<FileQuestion className="h-10 w-10" />} title="Týždeň neexistuje">
        <Link to="/" className="text-indigo-700 underline dark:text-indigo-300">
          Späť na prehľad
        </Link>
      </EmptyState>
    )
  }
  if (!week.hasNotes) {
    return (
      <div className="space-y-5">
        <Link to={`/week/${week.id}`} className={buttonClass('ghost', '-ml-3')}>
          <ArrowLeft aria-hidden className="h-4 w-4" /> Week {week.week}: {week.title}
        </Link>
        <EmptyState icon={<BookOpenText className="h-10 w-10" />} title="Poznámky zatiaľ nie sú k dispozícii">
          Keď pribudne súbor <code>notes/week{String(week.week).padStart(2, '0')}.json</code>, poznámky sa tu zobrazia automaticky.
        </EmptyState>
      </div>
    )
  }
  if (load.status === 'loading') {
    return (
      <p className="py-10 text-center text-slate-500" role="status">
        Načítavam poznámky…
      </p>
    )
  }
  if (load.status === 'error' || !load.notes) {
    return (
      <EmptyState icon={<BookOpenText className="h-10 w-10" />} title="Poznámky sa nepodarilo načítať">
        {load.status === 'error' ? load.message : 'Súbor poznámok nemá platnú štruktúru.'}
        <div className="mt-3">
          <Button onClick={() => window.location.reload()}>Skúsiť znova</Button>
        </div>
      </EmptyState>
    )
  }
  return <NotesView week={week} notes={load.notes} issues={load.issues} />
}
