import { describe, expect, it } from 'vitest'
import week01 from '../data/questions/exam/week01.json'
import week02 from '../data/questions/exam/week02.json'
import week03 from '../data/questions/exam/week03.json'
import { ALL_QUESTIONS, DATA_ISSUES, WEEKS, getQuestion, getQuestionCategory, poolQuestions } from '../data/registry'
import { validateAll, validateWeekBank } from '../data/validate'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

describe('question bank', () => {
  it('week01.json is valid and imports all 88 questions with unique IDs', () => {
    const { bank, issues } = validateWeekBank(week01, 'week01.json')
    expect(issues).toEqual([])
    expect(bank?.questions).toHaveLength(88)
    expect(DATA_ISSUES).toEqual([])
    const ids = ALL_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(getQuestion('w01-001')?.type).toBe('code_multi')
  })

  it('registry: weeks 1–3 have their real counts, weeks 4–5 and 7–10 are empty, no week 6', () => {
    const counts: Record<number, number> = { 1: week01.questions.length, 2: week02.questions.length, 3: week03.questions.length }
    for (const [n, count] of Object.entries(counts)) {
      const w = WEEKS.find((x) => x.week === Number(n))!
      expect(w.pending).toBe(false)
      expect(w.exam).toHaveLength(count)
      expect(w.general).toHaveLength(40)
      expect(w.questions).toHaveLength(count + 40)
    }
    const others = WEEKS.filter((w) => !(w.week in counts))
    expect(others.map((w) => w.week)).toEqual([4, 5, 7, 8, 9, 10])
    for (const w of others) {
      expect(w.pending).toBe(true)
      expect(w.questions).toHaveLength(0)
    }
    expect(WEEKS.find((w) => w.week === 6)).toBeUndefined()
  })

  it('contains every supported type', () => {
    const types = new Set(ALL_QUESTIONS.map((q) => q.type))
    expect([...types].sort()).toEqual(
      ['code_fill', 'code_multi', 'code_single', 'graph_multi', 'short_answer', 'theory_multi', 'theory_single', 'true_false'].sort(),
    )
  })
})

describe('validator rejects broken files with file name and ID', () => {
  const base = () => clone(week01) as unknown as { questions: Record<string, unknown>[] } & Record<string, unknown>

  it('duplicate question id', () => {
    const b = base()
    b.questions[1].id = b.questions[0].id
    const r = validateWeekBank(b, 'bad.json')
    expect(r.bank).toBeNull()
    expect(r.issues[0]).toMatchObject({ file: 'bad.json', questionId: 'w01-001' })
  })

  it('unsupported type and bad difficulty', () => {
    const b = base()
    b.questions[0].type = 'essay'
    b.questions[1].difficulty = 'insane'
    const msgs = validateWeekBank(b, 'bad.json').issues.map((i) => i.message).join('\n')
    expect(msgs).toMatch(/Nepodporovaný type/)
    expect(msgs).toMatch(/difficulty/)
  })

  it('single-answer question with two correct options', () => {
    const b = base()
    const q = b.questions.find((x) => x.type === 'theory_single')!
    q.correctOptionIds = ['o1', 'o2']
    expect(validateWeekBank(b, 'x.json').issues.some((i) => /práve 1 správnu/.test(i.message))).toBe(true)
  })

  it('non-existing correct id, empty prompt', () => {
    const b = base()
    b.questions[0].correctOptionIds = ['zzz']
    b.questions[1].prompt = '  '
    const msgs = validateWeekBank(b, 'x.json').issues.map((i) => i.message)
    expect(msgs.some((m) => m.includes('"zzz"'))).toBe(true)
    expect(msgs.some((m) => m.includes('prompt'))).toBe(true)
  })

  it('code_fill: duplicated placeholder, orphan blank and missing blank', () => {
    const b = base()
    const q = b.questions.find((x) => x.type === 'code_fill')! as { code: string; blanks: { id: string }[] }
    q.code = q.code.replace('{{b2}}', '{{b1}}') + '\n{{b9}}'
    const msgs = validateWeekBank(b, 'x.json').issues.map((i) => i.message).join('\n')
    expect(msgs).toMatch(/\{\{b1\}\} sa v kóde vyskytuje 2×/)
    expect(msgs).toMatch(/Blank "b2" nemá v kóde placeholder/)
    expect(msgs).toMatch(/\{\{b9\}\} nemá definovaný blank/)
  })

  it('short_answer: wrong expected types', () => {
    const b = base()
    const q = b.questions.find((x) => x.type === 'short_answer')! as { fields: Record<string, unknown>[] }
    q.fields[0].expected = 'abc'
    expect(validateWeekBank(b, 'x.json').issues.some((i) => /expected/.test(i.message))).toBe(true)
  })

  it('graph: series length must match x', () => {
    const b = base()
    const q = b.questions.find((x) => x.type === 'graph_multi')! as { chart: { series: { values: number[] }[] } }
    q.chart.series[0].values.pop()
    expect(validateWeekBank(b, 'x.json').issues.some((i) => /hodnôt, x má/.test(i.message))).toBe(true)
  })

  it('cross-file duplicate IDs are rejected', () => {
    const second = clone(week01) as unknown as Record<string, unknown>
    second.week = 2
    const r = validateAll({ 'exam/week01.json': week01, 'exam/week99.json': second })
    expect(r.banks).toHaveLength(1)
    expect(r.issues.some((i) => i.file === 'exam/week99.json' && /už existuje/.test(i.message))).toBe(true)
  })
})

describe('categories (Exam Practice / General Knowledge / All Questions)', () => {
  const generalFiles = import.meta.glob<{ questions: { id: string }[] }>('../data/questions/general/week*.json', { eager: true, import: 'default' })
  const generalCount = Object.values(generalFiles).reduce((n, b) => n + b.questions.length, 0)

  it('exam banks are imported unchanged (same IDs, content and correct answers)', () => {
    const banks = { 1: week01, 2: week02, 3: week03 }
    for (const [n, bank] of Object.entries(banks)) {
      const w = WEEKS.find((x) => x.week === Number(n))!
      expect(w.exam).toEqual(bank.questions)
    }
    expect(WEEKS.reduce((n, w) => n + w.exam.length, 0)).toBe(248)
  })

  it('categories are disjoint and All Questions is their union without duplicates', () => {
    for (const w of WEEKS) {
      const exam = new Set(poolQuestions(w, 'exam').map((q) => q.id))
      const general = new Set(poolQuestions(w, 'general').map((q) => q.id))
      const all = poolQuestions(w, 'all').map((q) => q.id)
      expect([...exam].some((id) => general.has(id))).toBe(false)
      expect(new Set(all).size).toBe(all.length)
      expect(all.length).toBe(exam.size + general.size)
    }
    const ids = ALL_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBe(248 + generalCount)
    expect(WEEKS.reduce((n, w) => n + w.general.length, 0)).toBe(generalCount)
  })

  it('category comes from the source bank, not from difficulty', () => {
    const easyExam = WEEKS.flatMap((w) => w.exam).filter((q) => q.difficulty === 'easy')
    expect(easyExam.length).toBeGreaterThan(0)
    for (const q of easyExam) expect(getQuestionCategory(q.id)).toBe('exam_practice')
    for (const w of WEEKS) for (const q of w.general) expect(getQuestionCategory(q.id)).toBe('general_knowledge')
  })

  it('the same week may exist once per category folder; a duplicate ID across banks is reported', () => {
    const gk = clone(week01) as unknown as { questions: Record<string, unknown>[] } & Record<string, unknown>
    gk.questions = gk.questions.slice(0, 2).map((q, i) => ({ ...q, id: `w01-gk-00${i + 1}` }))
    const ok = validateAll({ 'exam/week01.json': week01, 'general/week01.json': gk })
    expect(ok.issues).toEqual([])
    expect(ok.banks).toHaveLength(2)
    gk.questions[0].id = 'w01-001'
    const bad = validateAll({ 'exam/week01.json': week01, 'general/week01.json': gk })
    expect(bad.banks).toHaveLength(1)
    expect(bad.issues.some((i) => i.file === 'general/week01.json' && /už existuje/.test(i.message))).toBe(true)
  })
})

