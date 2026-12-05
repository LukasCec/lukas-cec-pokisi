import { Maximize2, Table2 } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ChartData, ImageChart, QuestionChart } from '../../types/question'
import { resolveChartImage } from '../../data/registry'
import { ImageLightbox } from '../notes/ImageLightbox'
import { Collapse } from '../ui/Collapse'
import { DataTable } from './DataTable'

// Neutral series palette (deliberately no green/red/amber – those are reserved for evaluation state).
const COLORS = ['#6366f1', '#0891b2', '#a855f7', '#64748b']
const DASHES = ['', '6 4', '2 3', '10 3 2 3']
const SHAPES = ['circle', 'square', 'triangle', 'diamond'] as const

function fmt(v: unknown): string {
  if (typeof v !== 'number') return String(v)
  const r = Math.round(v * 10000) / 10000
  return String(r).replace('.', ',')
}

function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p
}

/**
 * Y range from the data when yMin / yMax are not given (explicit bounds always win).
 * Bars always include 0; negative values (e.g. coefficients) are always shown together with 0.
 */
export function chartDomain(chart: ChartData): [number, number] {
  const values = chart.series.flatMap((s) => s.values)
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (chart.kind === 'bar' || lo < 0) {
    lo = Math.min(lo, 0)
    hi = Math.max(hi, 0)
  }
  if (hi === lo) {
    hi += Math.abs(hi) || 1
    lo -= chart.kind === 'bar' && lo >= 0 ? 0 : Math.abs(lo) || 1
  }
  const step = niceStep((hi - lo) / 5)
  const pad = (hi - lo) * 0.04
  let min = Math.floor((lo - (lo === 0 ? 0 : pad)) / step) * step
  const max = Math.ceil((hi + (hi === 0 ? 0 : pad)) / step) * step
  if (lo >= 0 && min < 0) min = 0 // never invent a negative axis for positive-only data
  return [chart.yMin ?? Math.round(min * 1e9) / 1e9, chart.yMax ?? Math.round(max * 1e9) / 1e9]
}

/** Evenly spaced "nice" ticks inside the domain (recharts' own ticks get uneven with explicit bounds). */
export function chartTicks([lo, hi]: [number, number]): number[] {
  const step = niceStep((hi - lo) / 5)
  const out: number[] = []
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v * 1e9) / 1e9)
  return out
}

/** Chart of a graph question: numeric (line / bar from data) or a pre-rendered PNG image. */
export function ChartView({ chart }: { chart: QuestionChart }) {
  return chart.kind === 'image' ? <ImageChartView chart={chart} /> : <NumericChartView chart={chart} />
}

/** Embedded PNG chart (data URI). Original colours on white also in dark mode; never cropped; click to zoom. */
function ImageChartView({ chart }: { chart: ImageChart }) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState<{ key: string; src: string | null } | null>(null)
  useEffect(() => {
    let alive = true
    resolveChartImage(chart.src).then(
      (src) => alive && setLoaded({ key: chart.src, src }),
      () => alive && setLoaded({ key: chart.src, src: null }),
    )
    return () => {
      alive = false
    }
  }, [chart.src])
  const state = loaded?.key === chart.src ? loaded : null
  if (!state || !state.src) {
    return (
      <figure className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div role="img" aria-label={chart.alt} className="flex aspect-[2/1] items-center justify-center rounded-md bg-slate-100 p-4 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {state ? 'Obrázok grafu sa nepodarilo načítať.' : 'Načítavam graf…'}
        </div>
        {chart.caption && <figcaption className="mt-2 text-xs text-slate-600 dark:text-slate-400">{chart.caption}</figcaption>}
      </figure>
    )
  }
  const src = state.src
  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-2 sm:p-3 dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full cursor-zoom-in rounded-md bg-white p-1 focus-visible:outline-2 focus-visible:outline-indigo-500"
        aria-label={`Zväčšiť graf: ${chart.alt}`}
      >
        <img src={src} alt={chart.alt} loading="lazy" decoding="async" className="mx-auto block h-auto max-h-[70dvh] w-full object-contain" />
      </button>
      {/* Zoom control below the image, so it never covers axes, legend or values. */}
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>{chart.caption}</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950"
        >
          <Maximize2 aria-hidden className="h-4 w-4" /> Zväčšiť graf
        </button>
      </figcaption>
      {open && <ImageLightbox src={src} alt={chart.alt} caption={chart.caption} onClose={() => setOpen(false)} />}
    </figure>
  )
}

/** Generic chart from the `chart` JSON. No hardcoded answers, no "best value" marks. X keeps the exact JSON order. */
function NumericChartView({ chart }: { chart: ChartData }) {
  const [showTable, setShowTable] = useState(false)
  const tableId = useId()
  const data = chart.x.map((x, i) => {
    const row: Record<string, string | number> = { x: String(x) }
    chart.series.forEach((s, si) => (row[`s${si}`] = s.values[i]))
    return row
  })
  const domain = chartDomain(chart)
  const hasNegative = domain[0] < 0
  const summary = `${chart.kind === 'bar' ? 'Stĺpcový' : 'Čiarový'} graf: os x „${chart.xLabel}“, os y „${chart.yLabel}“, séria: ${chart.series
    .map((s) => s.name)
    .join(', ')}. Hodnoty sú v tabuľke pod grafom.`

  const common = {
    data,
    margin: { top: 8, right: 12, bottom: 28, left: 4 },
    accessibilityLayer: true,
  }
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} />
      <XAxis
        dataKey="x"
        interval={0}
        tick={{ fill: 'currentColor', fontSize: 12 }}
        stroke="currentColor"
        strokeOpacity={0.4}
        label={{ value: chart.xLabel, position: 'insideBottom', offset: -18, fill: 'currentColor', fontSize: 12 }}
      />
      <YAxis
        domain={domain}
        ticks={chartTicks(domain)}
        allowDataOverflow={chart.yMin !== undefined || chart.yMax !== undefined}
        width={56}
        tick={{ fill: 'currentColor', fontSize: 12 }}
        tickFormatter={fmt}
        stroke="currentColor"
        strokeOpacity={0.4}
        label={{ value: chart.yLabel, angle: -90, position: 'insideLeft', offset: 10, fill: 'currentColor', fontSize: 12, style: { textAnchor: 'middle' } }}
      />
      <Tooltip
        formatter={(v, name) => [fmt(v), name]}
        contentStyle={{ background: 'var(--tt-bg)', border: '1px solid var(--tt-border)', borderRadius: 8, color: 'var(--tt-fg)', fontSize: 13 }}
        labelStyle={{ color: 'var(--tt-fg)', fontWeight: 600 }}
        cursor={{ fill: 'currentColor', fillOpacity: 0.06, stroke: 'currentColor', strokeOpacity: 0.3 }}
      />
      <Legend verticalAlign="top" wrapperStyle={{ fontSize: 13, paddingBottom: 4 }} />
      {hasNegative && <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.55} />}
    </>
  )

  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <p className="sr-only">{summary}</p>
      <div className="h-64 w-full text-slate-600 sm:h-72 dark:text-slate-300">
        <ResponsiveContainer width="100%" height="100%">
          {chart.kind === 'bar' ? (
            <BarChart {...common}>
              {axes}
              {chart.series.map((s, i) => (
                <Bar key={s.name} dataKey={`s${i}`} name={s.name} fill={COLORS[i % COLORS.length]} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              ))}
            </BarChart>
          ) : (
            <LineChart {...common}>
              {axes}
              {chart.series.map((s, i) => (
                <Line
                  key={s.name}
                  dataKey={`s${i}`}
                  name={s.name}
                  type="linear"
                  stroke={COLORS[i % COLORS.length]}
                  strokeWidth={2}
                  strokeDasharray={DASHES[i % DASHES.length]}
                  dot={{ r: 4, strokeWidth: 2 }}
                  legendType={SHAPES[i % SHAPES.length]}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>{chart.caption}</span>
        <button
          type="button"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((v) => !v)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950"
        >
          <Table2 aria-hidden className="h-4 w-4" />
          {showTable ? 'Skryť tabuľku hodnôt' : 'Zobraziť tabuľku hodnôt'}
        </button>
      </figcaption>
      <Collapse open={showTable} id={tableId}>
        <div className="mt-2">
          <DataTable
            caption={`Hodnoty grafu (${chart.yLabel})`}
            table={{ headers: [chart.xLabel, ...chart.series.map((s) => s.name)], rows: chart.x.map((x, i) => [String(x), ...chart.series.map((s) => s.values[i])]) }}
            numberFormat={(n) => String(n).replace('.', ',')}
          />
        </div>
      </Collapse>
    </figure>
  )
}
