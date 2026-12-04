import { describe, expect, it } from 'vitest'
import week01 from '../data/weeks/week01.json'
import week02 from '../data/weeks/week02.json'
import week03 from '../data/weeks/week03.json'
import { ALL_QUESTIONS, DATA_ISSUES, WEEKS, getQuestion } from '../data/registry'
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
      expect(w.questions).toHaveLength(count)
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
    const r = validateAll({ 'week01.json': week01, 'week99.json': second })
    expect(r.banks).toHaveLength(1)
    expect(r.issues.some((i) => i.file === 'week99.json' && /už existuje/.test(i.message))).toBe(true)
  })
})
