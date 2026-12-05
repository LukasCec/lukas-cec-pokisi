// Question bank contract (schemaVersion 1). Mirrors src/data/questions/{exam,general,additional}/weekNN.json.

export type Difficulty = 'easy' | 'medium' | 'hard'
export type Origin = 'course_inspired' | 'discord_inspired' | 'original' | 'experiment'
export type Instruction = 'select_true' | 'select_false'

export type QuestionType =
  | 'theory_single'
  | 'theory_multi'
  | 'true_false'
  | 'code_single'
  | 'code_multi'
  | 'code_fill'
  | 'short_answer'
  | 'graph_multi'

export interface ChoiceOption {
  id: string
  text: string
  explanation: string
}

export interface TableData {
  headers: string[]
  rows: (string | number)[][]
}

export interface ChartSeries {
  name: string
  values: number[]
}

/** Numeric chart rendered from data (original schema). */
export interface ChartData {
  kind: 'line' | 'bar'
  xLabel: string
  yLabel: string
  x: (string | number)[]
  series: ChartSeries[]
  yMin?: number
  yMax?: number
  caption?: string
}

/** Pre-rendered chart embedded as a PNG data URI (schemaVersion 1 extension). */
export interface ImageChart {
  kind: 'image'
  /** data:image/png;base64,... – never an external URL. */
  src: string
  alt: string
  caption?: string
}

export type QuestionChart = ChartData | ImageChart

interface BaseQuestion {
  id: string
  topic: string
  difficulty: Difficulty
  origin: Origin
  prompt: string
  explanation: string
  table?: TableData
}

interface ChoiceBase extends BaseQuestion {
  options: ChoiceOption[]
  correctOptionIds: string[]
  instruction?: Instruction
}

export interface TheorySingleQuestion extends ChoiceBase {
  type: 'theory_single'
  code?: string
}
export interface TheoryMultiQuestion extends ChoiceBase {
  type: 'theory_multi'
  code?: string
}
export interface TrueFalseQuestion extends ChoiceBase {
  type: 'true_false'
  code?: string
}
export interface CodeSingleQuestion extends ChoiceBase {
  type: 'code_single'
  code: string
}
export interface CodeMultiQuestion extends ChoiceBase {
  type: 'code_multi'
  code: string
}
export interface GraphMultiQuestion extends ChoiceBase {
  type: 'graph_multi'
  chart: QuestionChart
  code?: string
}

export interface Blank {
  id: string
  options: ChoiceOption[]
  correctOptionId: string
  explanation: string
}

export interface CodeFillQuestion extends BaseQuestion {
  type: 'code_fill'
  code: string
  blanks: Blank[]
}

interface FieldBase {
  id: string
  label: string
  explanation: string
}
export interface IntegerField extends FieldBase {
  kind: 'integer'
  expected: number
  tolerance?: number
}
export interface NumberField extends FieldBase {
  kind: 'number'
  expected: number
  tolerance?: number
}
export interface ShapeField extends FieldBase {
  kind: 'shape'
  expected: number[]
}
export type ShortField = IntegerField | NumberField | ShapeField

export interface ShortAnswerQuestion extends BaseQuestion {
  type: 'short_answer'
  code?: string
  fields: ShortField[]
}

export type ChoiceQuestion =
  | TheorySingleQuestion
  | TheoryMultiQuestion
  | TrueFalseQuestion
  | CodeSingleQuestion
  | CodeMultiQuestion
  | GraphMultiQuestion

export type Question = ChoiceQuestion | CodeFillQuestion | ShortAnswerQuestion

export interface WeekSource {
  title: string
  url: string
}

export interface WeekBank {
  schemaVersion: 1
  week: number
  title: string
  description: string
  sources: WeekSource[]
  questions: Question[]
}

export const SINGLE_ANSWER_TYPES: ReadonlySet<QuestionType> = new Set([
  'theory_single',
  'true_false',
  'code_single',
])

export function isChoiceQuestion(q: Question): q is ChoiceQuestion {
  return q.type !== 'code_fill' && q.type !== 'short_answer'
}

export function isSingleAnswer(q: Question): boolean {
  return SINGLE_ANSWER_TYPES.has(q.type)
}
