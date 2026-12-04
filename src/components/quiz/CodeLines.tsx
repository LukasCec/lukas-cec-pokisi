import { Fragment, type ReactNode } from 'react'
import { TOKEN_CLASS, tokenizeLine } from '../../lib/pythonTokens'

const PLACEHOLDER = /\{\{([A-Za-z][\w-]*)\}\}/g
// Private-use character used as a stand-in for placeholders while tokenizing,
// so highlighting stays correct even when a placeholder sits inside a string.
const SENTINEL = ''

export interface CodeLinesProps {
  code: string
  wrap: boolean
  /** Renders a real React element for each {{id}} placeholder. If omitted, placeholders are not expected. */
  renderPlaceholder?: (id: string, lineNumber: number) => ReactNode
  label?: string
}

/** Line number for each placeholder id (1-based). */
export function placeholderLines(code: string): Map<string, number> {
  const m = new Map<string, number>()
  code.split('\n').forEach((line, i) => {
    for (const match of line.matchAll(PLACEHOLDER)) m.set(match[1], i + 1)
  })
  return m
}

function renderLine(line: string, lineNumber: number, renderPlaceholder?: CodeLinesProps['renderPlaceholder']): ReactNode[] {
  const ids: string[] = []
  const replaced = renderPlaceholder
    ? line.replace(PLACEHOLDER, (_m, id: string) => {
        ids.push(id)
        return SENTINEL
      })
    : line
  let k = 0
  return tokenizeLine(replaced).map((tok, ti) => {
    const pieces = tok.text.split(SENTINEL)
    const content = pieces.map((piece, pi) => (
      <Fragment key={pi}>
        {piece}
        {pi < pieces.length - 1 && renderPlaceholder?.(ids[k++], lineNumber)}
      </Fragment>
    ))
    const cls = TOKEN_CLASS[tok.kind]
    return cls ? (
      <span key={ti} className={cls}>
        {content}
      </span>
    ) : (
      <Fragment key={ti}>{content}</Fragment>
    )
  })
}

/** Monospace code with line numbers. Long lines scroll inside this panel only (or wrap with hanging indent). */
export function CodeLines({ code, wrap, renderPlaceholder, label = 'Python kód' }: CodeLinesProps) {
  const lines = code.split('\n')
  const gutter = String(lines.length).length
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={`code-panel max-w-full rounded-lg border border-slate-200 bg-slate-50 py-3 font-mono text-[13px] leading-7 text-slate-800 sm:text-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 ${
        wrap ? 'overflow-x-hidden' : 'overflow-x-auto'
      }`}
    >
      <div className={wrap ? 'w-full' : 'w-max min-w-full'}>
        {lines.map((line, i) => {
          const indent = line.length - line.trimStart().length
          return (
            <div key={i} className="flex" data-line={i + 1}>
              <span
                aria-hidden
                className="sticky left-0 shrink-0 select-none bg-slate-50 pr-3 pl-3 text-right text-slate-400 dark:bg-slate-950 dark:text-slate-600"
                style={{ width: `${gutter + 2.5}ch` }}
              >
                {i + 1}
              </span>
              <code
                className={`block min-w-0 flex-1 pr-4 ${wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}`}
                style={wrap && indent ? { paddingLeft: `${indent}ch`, textIndent: `-${indent}ch` } : undefined}
              >
                {line.length ? renderLine(line, i + 1, renderPlaceholder) : '​'}
              </code>
            </div>
          )
        })}
      </div>
    </div>
  )
}
