import { Check, X } from 'lucide-react'
import type { ChoiceDetail } from '../../types/attempt'
import type { ChoiceOption, ChoiceQuestion as ChoiceQ } from '../../types/question'
import { isSingleAnswer } from '../../types/question'

export function orderOptions<T extends { id: string }>(options: readonly T[], order?: readonly string[]): T[] {
  if (!order) return options.slice()
  const byId = new Map(options.map((o) => [o.id, o]))
  const out = order.map((id) => byId.get(id)).filter((o): o is T => !!o)
  for (const o of options) if (!order.includes(o.id)) out.push(o)
  return out
}

interface Props {
  question: ChoiceQ
  selected: string[]
  onChange: (selected: string[]) => void
  locked: boolean
  optionOrder?: string[]
  detail?: ChoiceDetail
}

type Tone = 'ok' | 'missed' | 'bad' | 'neutral'

/**
 * Verdict for one option after evaluation. Speaks in terms of "your answer" and
 * "the correct answer"; options that were neither picked nor correct get no label.
 */
function verdict(shouldSelect: boolean, selected: boolean, single: boolean): { tone: Tone; text: string; icon: typeof Check } | null {
  if (shouldSelect && selected) return { tone: 'ok', text: single ? 'Tvoja odpoveď – správne' : 'Správne – označil si', icon: Check }
  if (shouldSelect && !selected) return { tone: 'missed', text: single ? 'Správna odpoveď' : 'Správna – chýba tvoje označenie', icon: Check }
  if (!shouldSelect && selected) return { tone: 'bad', text: single ? 'Tvoja odpoveď – nesprávne' : 'Nesprávna – nemal si ju označiť', icon: X }
  return null
}

const TONE: Record<Tone, string> = {
  ok: 'border-green-500 bg-green-50 dark:border-green-600 dark:bg-green-950/50',
  missed: 'border-dashed border-green-500 bg-white dark:border-green-600 dark:bg-slate-900',
  bad: 'border-red-500 bg-red-50 dark:border-red-600 dark:bg-red-950/50',
  neutral: 'border-slate-200 bg-white opacity-60 dark:border-slate-800 dark:bg-slate-900',
}
const TONE_TEXT: Record<Tone, string> = {
  ok: 'text-green-800 dark:text-green-300',
  missed: 'text-green-800 dark:text-green-300',
  bad: 'text-red-800 dark:text-red-300',
  neutral: '',
}

export function ChoiceQuestion({ question, selected, onChange, locked, optionOrder, detail }: Props) {
  const single = isSingleAnswer(question)
    const options: ChoiceOption[] = orderOptions(question.options, optionOrder)
  const name = `q-${question.id}`

  const toggle = (id: string) => {
    if (locked) return
    if (single) onChange([id])
    else onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
  }

  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{single ? 'Vyber jednu možnosť' : 'Vyber jednu alebo viac možností'}</legend>
      {options.map((o, i) => {
        const isSel = selected.includes(o.id)
        const d = detail?.options.find((x) => x.id === o.id)
        const v = d ? verdict(d.shouldSelect, d.selected, single) : null
        const tone: Tone | null = d ? (v?.tone ?? 'neutral') : null
        const Icon = v?.icon
        return (
          <label
            key={o.id}
            className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
              tone
                ? TONE[tone]
                : isSel
                  ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/60'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
            } ${locked ? 'cursor-default' : ''} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-500`}
          >
            <input
              type={single ? 'radio' : 'checkbox'}
              name={name}
              value={o.id}
              checked={isSel}
              disabled={locked}
              onChange={() => toggle(o.id)}
              className="mt-1 h-4 w-4 shrink-0 accent-indigo-600 focus-visible:outline-none"
            />
            <span className="min-w-0 flex-1">
              <span className="sr-only">Možnosť {i + 1}: </span>
              <span className="break-words whitespace-pre-wrap">{o.text}</span>
              {v && Icon && (
                <span className={`mt-1 flex items-center gap-1 text-xs font-semibold ${TONE_TEXT[v.tone]}`}>
                  <Icon aria-hidden className="h-3.5 w-3.5" />
                  {v.text}
                </span>
              )}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
