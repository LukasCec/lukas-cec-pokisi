// Study notes contract (schemaVersion 1). Mirrors src/data/notes/weekNN.json.
// Separate from the question bank contract. Rendered by components/notes/*.

export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold'; content: InlineNode[] }
  | { type: 'italic'; content: InlineNode[] }
  | { type: 'link'; href: string; content: InlineNode[] }

export type RichText = InlineNode[]

export type CalloutTone = 'warning' | 'result' | 'example' | 'tip'

export interface ParagraphBlock {
  id: string
  type: 'paragraph'
  content: RichText
}
export interface CalloutBlock {
  id: string
  type: 'callout'
  tone: CalloutTone
  content: RichText
}
export interface CodeBlock {
  id: string
  type: 'code'
  language: string
  code: string
  context: string
}
export interface TableBlock {
  id: string
  type: 'table'
  headers: RichText[]
  rows: RichText[][]
}
export interface FigureBlock {
  id: string
  type: 'figure'
  assetId: string
  alt: string
  caption: RichText
  interpretation?: RichText
}
export interface ComparisonCase {
  label: string
  tone: 'incorrect' | 'correct'
  code: string
  explanation: RichText
}
export interface ComparisonBlock {
  id: string
  type: 'comparison'
  title: string
  language: string
  sharedCode: string
  cases: ComparisonCase[]
}
export interface WorkedExampleBlock {
  id: string
  type: 'workedExample'
  title: string
  problem: RichText
  steps: RichText[]
  answer: RichText
}
export interface SelfCheckItem {
  id: string
  question: RichText
  answer: RichText
}
export interface SelfCheckBlock {
  id: string
  type: 'selfCheck'
  title: string
  items: SelfCheckItem[]
}

export type NotesBlock =
  | ParagraphBlock
  | CalloutBlock
  | CodeBlock
  | TableBlock
  | FigureBlock
  | ComparisonBlock
  | WorkedExampleBlock
  | SelfCheckBlock

export type NotesBlockType = NotesBlock['type']

export interface NotesSection {
  id: string
  title: string
  blocks: NotesBlock[]
  sections: NotesSection[]
}

export type AssetOrigin = 'illustration' | 'synthetic' | 'user_experiment' | 'computed'

export interface NotesAsset {
  mediaType: 'image/png'
  /** Full data URI, already prefixed with data:image/png;base64, */
  dataUri: string
  width: number
  height: number
  origin: AssetOrigin
  description: string
}

export interface StudyNotes {
  schemaVersion: 1
  week: number
  title: string
  language: string
  sources: { title: string; url: string }[]
  intro: NotesBlock[]
  sections: NotesSection[]
  assets: Record<string, NotesAsset>
}
