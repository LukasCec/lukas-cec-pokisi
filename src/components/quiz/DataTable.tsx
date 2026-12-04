import type { TableData } from '../../types/question'

export function DataTable({
  table,
  caption,
  numberFormat = (n) => String(n),
}: {
  table: TableData
  caption?: string
  numberFormat?: (n: number) => string
}) {
  return (
    <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800" tabIndex={0} role="region" aria-label={caption ?? 'Tabuľka dát'}>
      <table className="w-full border-collapse font-mono text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-slate-100 dark:bg-slate-800">
          <tr>
            <th scope="col" className="px-3 py-2 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span className="sr-only">Riadok</span>
            </th>
            {table.headers.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, ri) => (
            <tr key={ri} className="border-t border-slate-200 dark:border-slate-800">
              <th scope="row" className="px-3 py-1.5 text-left text-xs font-normal text-slate-500 dark:text-slate-400">
                {ri}
              </th>
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  className={`px-3 py-1.5 whitespace-nowrap ${cell === 'NaN' ? 'text-slate-400 italic dark:text-slate-500' : ''}`}
                >
                  {typeof cell === 'number' ? numberFormat(cell) : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
