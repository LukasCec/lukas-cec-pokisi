import { Check } from 'lucide-react'

interface Props {
  legend: string
  options: { value: string; label: string; count?: number }[]
  selected: string[]
  onToggle: (value: string) => void
}

/** Group of toggle chips (checkbox semantics). Nothing selected = no restriction. */
export function FilterGroup({ legend, options, selected, onToggle }: Props) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = selected.includes(o.value)
          return (
            <label
              key={o.value}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-500 ${
                on
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-950 dark:text-indigo-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onToggle(o.value)} />
              {on && <Check aria-hidden className="h-4 w-4" />}
              {o.label}
              {o.count !== undefined && <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">{o.count}</span>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
