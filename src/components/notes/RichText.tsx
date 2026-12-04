import { ExternalLink } from 'lucide-react'
import { isSafeHref } from '../../data/validateNotes'
import type { InlineNode, RichText as RichTextNodes } from '../../types/notes'

/**
 * Recursive inline renderer: text, <code>, <strong>, <em>, safe <a>. No HTML strings,
 * no dangerouslySetInnerHTML; whitespace and Unicode are preserved as-is.
 */
export function RichText({ nodes }: { nodes: RichTextNodes }) {
  return <>{nodes.map((n, i) => <Inline key={i} node={n} />)}</>
}

function Inline({ node }: { node: InlineNode }) {
  switch (node.type) {
    case 'text':
      return <>{node.text}</>
    case 'code':
      return (
        <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em] break-words text-slate-800 dark:bg-slate-800 dark:text-slate-100">
          {node.text}
        </code>
      )
    case 'bold':
      return (
        <strong className="font-semibold">
          <RichText nodes={node.content} />
        </strong>
      )
    case 'italic':
      return (
        <em>
          <RichText nodes={node.content} />
        </em>
      )
    case 'link':
      if (!isSafeHref(node.href)) return <RichText nodes={node.content} />
      return (
        <a
          href={node.href}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-baseline gap-0.5 text-indigo-700 underline underline-offset-2 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200"
        >
          <RichText nodes={node.content} />
          <ExternalLink aria-hidden className="h-3 w-3 shrink-0 self-center" />
          <span className="sr-only"> (otvorí sa v novom okne)</span>
        </a>
      )
    default: {
      const unknown: never = node
      return (
        <span className="rounded bg-red-100 px-1 text-xs text-red-800 dark:bg-red-950 dark:text-red-300">
          [neznámy inline uzol {(unknown as { type?: string }).type}]
        </span>
      )
    }
  }
}

/** Plain text of a RichText array (search index, aria labels). */
export function plainText(nodes: RichTextNodes): string {
  let out = ''
  for (const n of nodes) out += n.type === 'text' || n.type === 'code' ? n.text : plainText(n.content)
  return out
}
