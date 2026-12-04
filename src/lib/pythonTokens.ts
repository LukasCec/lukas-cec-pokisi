// Tiny line-based Python tokenizer for highlighting. Produces plain text tokens
// (rendered as React text nodes, never as HTML).
export type TokenKind = 'keyword' | 'builtin' | 'string' | 'number' | 'comment' | 'operator' | 'function' | 'plain'

export interface Token {
  kind: TokenKind
  text: string
}

const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del',
  'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
])
const BUILTINS = new Set(['print', 'len', 'set', 'list', 'dict', 'range', 'next', 'abs', 'sum', 'min', 'max', 'sorted', 'zip', 'enumerate', 'int', 'float', 'str', 'tuple', 'round'])

// Order matters: comment, string, number, identifier, operator, whitespace, any char.
const TOKEN_RE =
  /(#.*$)|((?:[rRbBfFuU]{0,2})(?:"(?:[^"\\n]|\.)*"?|'(?:[^'\\n]|\.)*'?))|(\b\d+(?:\.\d*)?(?:[eE][+-]?\d+)?\b|\.\d+\b)|([A-Za-z_][A-Za-z0-9_]*)|([-+*/%=<>!&|^~@]+|[()[\]{}.,:;])|(\s+)|([\s\S])/gy

export function tokenizeLine(line: string): Token[] {
  const out: Token[] = []
  TOKEN_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while (TOKEN_RE.lastIndex < line.length && (m = TOKEN_RE.exec(line))) {
    const [text, comment, str, num, ident, op] = m
    let kind: TokenKind = 'plain'
    if (comment) kind = 'comment'
    else if (str) kind = 'string'
    else if (num) kind = 'number'
    else if (ident) {
      if (KEYWORDS.has(ident)) kind = 'keyword'
      else if (BUILTINS.has(ident)) kind = 'builtin'
      else if (line[TOKEN_RE.lastIndex] === '(') kind = 'function'
    } else if (op) kind = 'operator'
    const prev = out[out.length - 1]
    if (prev && prev.kind === kind && kind === 'plain') prev.text += text
    else out.push({ kind, text })
  }
  return out
}

export const TOKEN_CLASS: Record<TokenKind, string> = {
  keyword: 'text-violet-700 dark:text-violet-300 font-medium',
  builtin: 'text-sky-700 dark:text-sky-300',
  string: 'text-amber-800 dark:text-amber-200',
  number: 'text-teal-700 dark:text-teal-300',
  comment: 'text-slate-500 dark:text-slate-400 italic',
  operator: 'text-slate-600 dark:text-slate-400',
  function: 'text-indigo-700 dark:text-indigo-300',
  plain: '',
}
