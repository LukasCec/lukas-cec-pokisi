import { Table2 } from 'lucide-react'
import { useId, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ChartData } from '../../types/question'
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

/** Generic chart from the `chart` JSON. No hardcoded answers, no "best value" marks. */
export function ChartView({ chart }: { chart: ChartData }) {
  const [showTable, setShowTable] = useState(false)
  const tableId = useId()
  const data = chart.x.map((x, i) => {
    const row: Record<string, string | number> = { x: String(x) }
    chart.series.forEach((s, si) => (row[`s${si}`] = s.values[i]))
    return row
  })
  const domain: [number | 'auto', number | 'auto'] = [chart.yMin ?? 'auto', chart.yMax ?? 'auto']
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
        allowDataOverflow={false}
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
      <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: 13 }} />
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
