import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  ImageOff,
  Lightbulb,
  Maximize2,
  NotebookPen,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { createContext, useContext, useId, useState } from 'react'
import type {
  AssetOrigin,
  CalloutBlock,
  CalloutTone,
  CodeBlock,
  ComparisonBlock,
  ComparisonCase,
  FigureBlock,
  NotesAsset,
  NotesBlock,
  ParagraphBlock,
  SelfCheckBlock,
  TableBlock,
  WorkedExampleBlock,
} from '../../types/notes'
import { CodeLines } from '../quiz/CodeLines'
import { CopyButton } from '../quiz/CopyButton'
import { Collapse } from '../ui/Collapse'
import { ImageLightbox } from './ImageLightbox'
import { RichText } from './RichText'

export interface NotesRenderContext {
  assets: Record<string, NotesAsset>
  wrapCode: boolean
}
export const NotesContext = createContext<NotesRenderContext>({ assets: {}, wrapCode: false })

/** Single entry point for all note blocks: explicit switch on `type`, one component per type. */
export function NotesBlockRenderer({ block }: { block: NotesBlock }) {
  switch (block.type) {
    case 'paragraph':
      return <Paragraph block={block} />
    case 'callout':
      return <Callout block={block} />
    case 'code':
      return <Code block={block} />
    case 'table':
      return <Table block={block} />
    case 'figure':
      return <Figure block={block} />
    case 'comparison':
      return <Comparison block={block} />
    case 'workedExample':
      return <WorkedExample block={block} />
    case 'selfCheck':
      return <SelfCheck block={block} />
    default: {
      const unknown: never = block
      const b = unknown as { id?: string; type?: string }
      return (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          Blok „{b.id}“ má nepodporovaný typ „{b.type}“ a nedá sa zobraziť.
        </p>
      )
    }
  }
}

function Paragraph({ block }: { block: ParagraphBlock }) {
  return (
    <p className="leading-7 break-words whitespace-pre-wrap text-slate-800 dark:text-slate-200">
      <RichText nodes={block.content} />
    </p>
  )
}

const CALLOUT: Record<CalloutTone, { label: string; icon: LucideIcon; cls: string; iconCls: string }> = {
  warning: {
    label: 'Pozor',
    icon: AlertTriangle,
    cls: 'border-amber-300 bg-amber-50 dark:border-amber-800/70 dark:bg-amber-950/40',
    iconCls: 'text-amber-700 dark:text-amber-300',
  },
  result: {
    label: 'Výsledok behu',
    icon: FlaskConical,
    cls: 'border-sky-300 bg-sky-50 dark:border-sky-800/70 dark:bg-sky-950/40',
    iconCls: 'text-sky-700 dark:text-sky-300',
  },
  example: {
    label: 'Príklad',
    icon: NotebookPen,
    cls: 'border-violet-300 bg-violet-50 dark:border-violet-800/70 dark:bg-violet-950/40',
    iconCls: 'text-violet-700 dark:text-violet-300',
  },
  tip: {
    label: 'Tip',
    icon: Lightbulb,
    cls: 'border-emerald-300 bg-emerald-50 dark:border-emerald-800/70 dark:bg-emerald-950/40',
    iconCls: 'text-emerald-700 dark:text-emerald-300',
  },
}

function Callout({ block }: { block: CalloutBlock }) {
  const t = CALLOUT[block.tone] ?? CALLOUT.tip
  const Icon = t.icon
  return (
    <aside className={`flex gap-3 rounded-xl border p-4 ${t.cls}`} aria-label={t.label}>
      <Icon aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${t.iconCls}`} />
      <div className="min-w-0 leading-7">
        <p className={`text-xs font-semibold tracking-wide uppercase ${t.iconCls}`}>{t.label}</p>
        <p className="break-words whitespace-pre-wrap text-slate-800 dark:text-slate-200">
          <RichText nodes={block.content} />
        </p>
      </div>
    </aside>
  )
}

function CodePanel({ code, label, copyLabel, wrap }: { code: string; label: string; copyLabel: string; wrap: boolean }) {
  return (
    <div>
      <div className="flex justify-end">
        <CopyButton text={code} label={copyLabel} />
      </div>
      <CodeLines code={code} wrap={wrap} label={label} />
    </div>
  )
}

function Code({ block }: { block: CodeBlock }) {
  const { wrapCode } = useContext(NotesContext)
  return (
    <figure className="space-y-1">
      <div className="flex flex-wrap items-end justify-between gap-x-3">
        <figcaption className="min-w-0 pt-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="mr-1.5 rounded bg-slate-200 px-1.5 py-0.5 font-mono font-semibold text-slate-700 uppercase dark:bg-slate-800 dark:text-slate-300">
            {block.language}
          </span>
          {block.context}
        </figcaption>
        <CopyButton text={block.code} label="Kopírovať" />
      </div>
      <CodeLines code={block.code} wrap={wrapCode} label={`Kód (${block.language})`} />
    </figure>
  )
}

function Table({ block }: { block: TableBlock }) {
  return (
    <div role="region" aria-label="Tabuľka" tabIndex={0} className="max-w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full min-w-max border-collapse text-left text-sm sm:min-w-0">
        <thead className="bg-slate-100 dark:bg-slate-800/70">
          <tr>
            {block.headers.map((h, i) => (
              <th key={i} scope="col" className="border-b border-slate-200 px-3 py-2 align-bottom font-semibold dark:border-slate-700">
                <RichText nodes={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((r, ri) => (
            <tr key={ri} className="border-b border-slate-100 last:border-0 even:bg-slate-50/60 dark:border-slate-800 dark:even:bg-slate-900/60">
              {r.map((c, ci) => (
                <td key={ci} className="px-3 py-2 align-top leading-6 break-words">
                  <RichText nodes={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const ASSET_ORIGIN_LABELS: Record<AssetOrigin, string> = {
  illustration: 'Ilustračná schéma',
  synthetic: 'Syntetické dáta',
  user_experiment: 'Experiment používateľa',
  computed: 'Nový lokálny výpočet',
}

function Figure({ block }: { block: FigureBlock }) {
  const { assets } = useContext(NotesContext)
  const asset = assets[block.assetId]
  const [zoom, setZoom] = useState(false)
  const valid = asset && asset.mediaType === 'image/png' && asset.dataUri.startsWith('data:image/png;base64,')
  const caption = <RichText nodes={block.caption} />
  return (
    <figure className="space-y-3">
      {valid ? (
        <button
          type="button"
          onClick={() => setZoom(true)}
          className="group relative block w-full cursor-zoom-in rounded-xl border border-slate-200 bg-white p-2 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-slate-700"
          aria-label={`Zväčšiť obrázok: ${block.alt}`}
        >
          <img
            src={asset.dataUri}
            alt={block.alt}
            width={asset.width}
            height={asset.height}
            loading="lazy"
            decoding="async"
            className="mx-auto h-auto max-w-full"
          />
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md bg-slate-900/70 px-2 py-1 text-xs font-medium text-white opacity-80 group-hover:opacity-100">
            <Maximize2 aria-hidden className="h-3.5 w-3.5" /> Zväčšiť
          </span>
        </button>
      ) : (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-dashed border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <ImageOff aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            Obrázok „{block.alt}“ sa nepodarilo zobraziť (chýba alebo je neplatný asset <code>{block.assetId}</code>).
          </span>
        </div>
      )}
      <figcaption className="space-y-2 text-sm">
        <p className="text-slate-700 dark:text-slate-300">
          {asset && (
            <span className="mr-2 inline-block rounded bg-slate-200 px-1.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {ASSET_ORIGIN_LABELS[asset.origin] ?? asset.origin}
            </span>
          )}
          {caption}
        </p>
        {asset && <p className="text-xs text-slate-500 dark:text-slate-400">Pôvod: {asset.description}</p>}
        {block.interpretation && (
          <div className="rounded-lg border-l-4 border-indigo-400 bg-indigo-50/60 px-3 py-2 leading-6 dark:border-indigo-500 dark:bg-indigo-950/30">
            <p className="text-xs font-semibold tracking-wide text-indigo-800 uppercase dark:text-indigo-300">Ako čítať graf</p>
            <p className="text-slate-800 dark:text-slate-200">
              <RichText nodes={block.interpretation} />
            </p>
          </div>
        )}
      </figcaption>
      {zoom && valid && <ImageLightbox src={asset.dataUri} alt={block.alt} width={asset.width} height={asset.height} caption={caption} onClose={() => setZoom(false)} />}
    </figure>
  )
}

function ComparisonCard({ c, sharedCode, wrap }: { c: ComparisonCase; sharedCode: string; wrap: boolean }) {
  const ok = c.tone === 'correct'
  const Icon = ok ? CheckCircle2 : XCircle
  return (
    <section
      className={`min-w-0 space-y-2 rounded-xl border-2 p-3 ${
        ok ? 'border-green-500/70 bg-green-50/50 dark:border-green-700 dark:bg-green-950/20' : 'border-red-500/70 bg-red-50/50 dark:border-red-700 dark:bg-red-950/20'
      }`}
    >
      <h5 className={`flex items-center gap-1.5 font-semibold ${ok ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'}`}>
        <Icon aria-hidden className="h-5 w-5" />
        {c.label}
        <span className="sr-only">{ok ? ' (správne)' : ' (nesprávne)'}</span>
      </h5>
      <div className="flex flex-wrap justify-end gap-1">
        <CopyButton text={c.code} label="Kopírovať variant" />
        {sharedCode.trim() && <CopyButton text={`${sharedCode}\n\n${c.code}`} label="Kopírovať so setupom" />}
      </div>
      <CodeLines code={c.code} wrap={wrap} label={`${c.label} – kód`} />
      <p className="text-sm leading-6 text-slate-800 dark:text-slate-200">
        <RichText nodes={c.explanation} />
      </p>
    </section>
  )
}

function Comparison({ block }: { block: ComparisonBlock }) {
  const { wrapCode } = useContext(NotesContext)
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900/40" aria-label={`Porovnanie: ${block.title}`}>
      <h4 className="font-semibold">
        <span className="mr-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Porovnanie postupov ·</span> {block.title}
      </h4>
      {block.sharedCode.trim() && (
        <div>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">Spoločný setup (pre oba varianty)</p>
          <CodePanel code={block.sharedCode} label="Spoločný setup – kód" copyLabel="Kopírovať setup" wrap={wrapCode} />
        </div>
      )}
      <div className="grid gap-3 2xl:grid-cols-2">
        {block.cases.map((c, i) => (
          <ComparisonCard key={i} c={c} sharedCode={block.sharedCode} wrap={wrapCode} />
        ))}
      </div>
    </section>
  )
}

function WorkedExample({ block }: { block: WorkedExampleBlock }) {
  const [open, setOpen] = useState(true)
  const id = useId()
  return (
    <section className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/20" aria-label={`Riešený príklad: ${block.title}`}>
      <h4 className="flex items-center gap-2 font-semibold">
        <GraduationCap aria-hidden className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
        <span>
          <span className="text-xs font-semibold tracking-wide text-indigo-700 uppercase dark:text-indigo-300">Riešený príklad · </span>
          {block.title}
        </span>
      </h4>
      <p className="leading-7">
        <strong className="font-semibold">Zadanie: </strong>
        <RichText nodes={block.problem} />
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-indigo-800 hover:bg-indigo-100 dark:text-indigo-200 dark:hover:bg-indigo-900/50"
      >
        <ChevronDown aria-hidden className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        {open ? 'Skryť riešenie' : 'Zobraziť riešenie'}
      </button>
      <Collapse open={open} id={id}>
        <div className="space-y-3 p-0.5">
          <ol className="list-decimal space-y-1.5 pl-6 leading-7 marker:font-semibold marker:text-indigo-700 dark:marker:text-indigo-300">
            {block.steps.map((s, i) => (
              <li key={i}>
                <RichText nodes={s} />
              </li>
            ))}
          </ol>
          <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 leading-7 dark:border-green-800 dark:bg-green-950/40">
            <strong className="font-semibold text-green-800 dark:text-green-300">Výsledok: </strong>
            <RichText nodes={block.answer} />
          </p>
        </div>
      </Collapse>
    </section>
  )
}

function SelfCheckItemView({ item }: { item: SelfCheckBlock['items'][number] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <p className="leading-7">
        <RichText nodes={item.question} />
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
      >
        <ChevronDown aria-hidden className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        {open ? 'Skryť odpoveď' : 'Zobraziť odpoveď'}
      </button>
      <Collapse open={open} id={id}>
        <p className="mt-1 rounded-md bg-slate-50 px-3 py-2 leading-7 dark:bg-slate-800/60">
          <RichText nodes={item.answer} />
        </p>
      </Collapse>
    </li>
  )
}

/** Self-check questions inside notes: reveal-only, never part of the question bank or stats. */
function SelfCheck({ block }: { block: SelfCheckBlock }) {
  return (
    <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20" aria-label={`Samokontrola: ${block.title}`}>
      <h4 className="flex items-center gap-2 font-semibold">
        <HelpCircle aria-hidden className="h-5 w-5 text-amber-700 dark:text-amber-300" />
        {block.title}
      </h4>
      <p className="text-xs text-slate-600 dark:text-slate-400">Samokontrola – odpovede sa nikam neukladajú a nepočítajú sa do štatistík.</p>
      <ol className="space-y-2">
        {block.items.map((it) => (
          <SelfCheckItemView key={it.id} item={it} />
        ))}
      </ol>
    </section>
  )
}
