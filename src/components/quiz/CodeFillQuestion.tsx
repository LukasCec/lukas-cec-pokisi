import { useMemo } from 'react'
import type { PartsDetail } from '../../types/attempt'
import type { CodeFillQuestion as CodeFillQ } from '../../types/question'
import { userCode } from '../../lib/scoring'
import { orderOptions } from './ChoiceQuestion'
import { CodeLines, placeholderLines } from './CodeLines'
import { CopyButton } from './CopyButton'
import { InlineCodeSelect } from './InlineCodeSelect'

interface Props {
  question: CodeFillQ
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
  locked: boolean
  blankOptionOrder?: Record<string, string[]>
  detail?: PartsDetail
  wrap: boolean
}

export function CodeFillQuestion({ question, values, onChange, locked, blankOptionOrder, detail, wrap }: Props) {
  const lines = useMemo(() => placeholderLines(question.code), [question.code])
  const order = useMemo(() => {
    const ids: string[] = []
    for (const m of question.code.matchAll(/\{\{([A-Za-z][\w-]*)\}\}/g)) ids.push(m[1])
    return ids
  }, [question.code])
  const filled = question.blanks.filter((b) => !!values[b.id]).length

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-400">
        <span>
          Doplň {question.blanks.length} {question.blanks.length >= 5 ? 'miest' : 'miesta'} priamo v kóde · vyplnené {filled}/
          {question.blanks.length}
        </span>
        {!detail && <CopyButton text={userCode(question, values)} label="Kopírovať môj kód" />}
      </div>
      <CodeLines
        code={question.code}
        wrap={wrap}
        label="Python kód s medzerami na doplnenie"
        renderPlaceholder={(id, lineNumber) => {
          const blank = question.blanks.find((b) => b.id === id)
          if (!blank) return null
          return (
            <InlineCodeSelect
              key={id}
              blankId={id}
              index={order.indexOf(id) + 1}
              lineNumber={lines.get(id) ?? lineNumber}
              options={orderOptions(blank.options, blankOptionOrder?.[id])}
              value={values[id]}
              locked={locked}
              status={detail?.parts.find((p) => p.id === id)?.status}
              onChange={(optionId) => {
                const next = { ...values }
                if (optionId) next[id] = optionId
                else delete next[id]
                onChange(next)
              }}
            />
          )
        }}
      />
    </div>
  )
}
