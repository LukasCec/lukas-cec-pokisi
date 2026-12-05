import { fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { describe, expect, it } from 'vitest'
import { App } from '../app/App'
import { reducer, type StudyState } from '../app/store'
import { ChartView, chartDomain, chartTicks } from '../components/quiz/ChartView'
import extra2 from '../data/questions/additional/week02.json'
import extra3 from '../data/questions/additional/week03.json'
import {
  ADDITIONAL_QUESTIONS,
  ALL_QUESTIONS,
  DATA_ISSUES,
  EVERY_QUESTION,
  WEEKS,
  getQuestion,
  getQuestionCategory,
  getQuestionWeek,
  poolQuestions,
} from '../data/registry'
import { validateWeekBank } from '../data/validate'
import { buildMixedQueue, countAdjacentRepeats, familyOf } from '../lib/mixedQueue'
import { scoreQuestion } from '../lib/scoring'
import { DEFAULT_SETTINGS, KEYS } from '../lib/storage'
import type { AttemptRecord } from '../types/attempt'
import type { ChartData, ChoiceQuestion, ImageChart, Question, WeekBank } from '../types/question'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const renderApp = (hash: string) => {
  window.location.hash = hash
  return render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
const stored = <T,>(key: keyof typeof KEYS): T | undefined => {
  const raw = localStorage.getItem(KEYS[key])
  return raw ? (JSON.parse(raw).data as T) : undefined
}
const banks = [extra2, extra3] as unknown as WeekBank[]
const weekOf = (q: Question) => getQuestionWeek(q.id)!.week

describe('Ďalšie testy – data', () => {
  it('both banks pass validation: 40 questions each (20 graph, 8 + 8 theory, 4 true/false), 80 unique prefixed IDs', () => {
    expect(DATA_ISSUES).toEqual([])
    const ids = new Set<string>()
    for (const [i, raw] of [extra2, extra3].entries()) {
      const r = validateWeekBank(raw, `additional/week0${i + 2}.json`)
      expect(r.issues).toEqual([])
      const counts: Record<string, number> = {}
      for (const q of r.bank!.questions) {
        counts[q.type] = (counts[q.type] ?? 0) + 1
        expect(q.id.startsWith(`w0${i + 2}-extra-`)).toBe(true)
        ids.add(q.id)
      }
      expect(counts).toEqual({ graph_multi: 20, theory_single: 8, theory_multi: 8, true_false: 4 })
    }
    expect(ids.size).toBe(80)
    expect(ADDITIONAL_QUESTIONS).toHaveLength(80)
  })

  it('six graph questions carry an embedded PNG (data URI + alt), the rest are numeric line/bar charts', () => {
    const charts = banks.flatMap((b) => b.questions).flatMap((q) => (q.type === 'graph_multi' ? [q.chart] : []))
    const images = charts.filter((c): c is ImageChart => c.kind === 'image')
    expect(images).toHaveLength(6)
    for (const c of images) {
      expect(c.src.startsWith('data:image/png;base64,')).toBe(true)
      expect(c.alt.length).toBeGreaterThan(10)
    }
    expect(charts.filter((c) => c.kind === 'line').length).toBeGreaterThan(0)
    expect(charts.filter((c) => c.kind === 'bar').length).toBeGreaterThan(0)
  })

  it('is a separate category: not in Exam, GK, All Questions or ALL_QUESTIONS; resolvable by ID', () => {
    for (const w of WEEKS) {
      const additional = new Set(w.additional.map((q) => q.id))
      for (const pool of ['general', 'exam', 'all'] as const) expect(poolQuestions(w, pool).some((q) => additional.has(q.id))).toBe(false)
    }
    expect(ALL_QUESTIONS).toHaveLength(368)
    expect(ALL_QUESTIONS.some((q) => q.id.includes('-extra-'))).toBe(false)
    expect(EVERY_QUESTION).toHaveLength(368 + 80)
    expect(getQuestionCategory('w03-extra-030')).toBe('additional')
    expect(getQuestion('w02-extra-001')).toBeDefined()
    expect(WEEKS.filter((w) => w.additional.length).map((w) => w.week)).toEqual([2, 3])
  })
})

describe('Ďalšie testy – image chart schema', () => {
  const bankWith = (chart: unknown): unknown => {
    const b = clone(extra2) as unknown as { questions: Record<string, unknown>[] }
    const q = b.questions.find((x) => x.type === 'graph_multi')!
    q.chart = chart
    b.questions = [q]
    return b
  }
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

  it('kind=image needs no axes / x / series', () => {
    expect(validateWeekBank(bankWith({ kind: 'image', src: png, alt: 'Ilustračný bodový graf dvoch skupín' }), 'f').issues).toEqual([])
  })
  it('rejects external URLs, non-PNG data URIs and a missing alt', () => {
    const msgs = (c: unknown) => validateWeekBank(bankWith(c), 'f').issues.map((i) => i.message).join('\n')
    expect(msgs({ kind: 'image', src: 'https://example.com/a.png', alt: 'Popis grafu s osami' })).toMatch(/PNG data URI/)
    expect(msgs({ kind: 'image', src: 'data:image/jpeg;base64,AAAA', alt: 'Popis grafu s osami' })).toMatch(/PNG data URI/)
    expect(msgs({ kind: 'image', src: png })).toMatch(/alt/)
  })
  it('lazy-image placeholders (production build) are accepted only by the app registry, never in source files', () => {
    const lazy = { kind: 'image', src: 'lazy-image:w02-extra-031', alt: 'Ilustračný bodový graf dvoch skupín' }
    expect(validateWeekBank(bankWith(lazy), 'f').issues.length).toBeGreaterThan(0)
    expect(validateWeekBank(bankWith(lazy), 'f', { allowLazyImages: true }).issues).toEqual([])
  })
  it('numeric charts still require series', () => {
    expect(validateWeekBank(bankWith({ kind: 'line', xLabel: 'a', yLabel: 'b', x: [1, 2] }), 'f').issues.length).toBeGreaterThan(0)
  })
})

describe('Ďalšie testy – chart rendering', () => {
  const base: ChartData = { kind: 'bar', xLabel: 'x', yLabel: 'y', x: ['a', 'b'], series: [{ name: 's', values: [3, 7] }] }

  it('axis range: bars start at 0, negatives always include 0, explicit bounds win', () => {
    expect(chartDomain(base)[0]).toBe(0)
    const neg = chartDomain({ ...base, series: [{ name: 's', values: [12, -8] }] })
    expect(neg[0]).toBeLessThanOrEqual(-8)
    expect(neg[1]).toBeGreaterThanOrEqual(12)
    expect(chartDomain({ ...base, kind: 'line', yMin: 0.5, yMax: 0.9, series: [{ name: 's', values: [0.6, 0.7] }] })).toEqual([0.5, 0.9])
    expect(chartTicks([-10, 15])).toEqual([-10, -5, 0, 5, 10, 15])
  })

  it('line chart keeps the exact (descending) alpha order of chart.x', () => {
    const q = getQuestion('w03-extra-028') as ChoiceQuestion & { chart: ChartData }
    render(<ChartView chart={q.chart} />)
    fireEvent.click(screen.getByRole('button', { name: 'Zobraziť tabuľku hodnôt' }))
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(q.chart.x.map(String))
    expect(q.chart.x.map(String)).toEqual(['100', '10', '1', '0.1', '0.01'])
  })

  it('image chart: safe <img> with alt, zoom dialog with Escape and restored focus', async () => {
    const q = getQuestion('w03-extra-030') as ChoiceQuestion & { chart: ImageChart }
    render(<ChartView chart={q.chart} />)
    const open = await screen.findByRole('button', { name: 'Zväčšiť graf' })
    const img = screen.getByRole('img', { name: q.chart.alt })
    expect(img.tagName).toBe('IMG')
    expect(img.getAttribute('src')).toBe(q.chart.src)
    expect(img.className).not.toMatch(/object-cover/)
    open.focus()
    fireEvent.click(open)
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Priblížiť' }))
    expect(within(dialog).getByRole('button', { name: /Priblíženie 150 %/ })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(open)
  })
})

describe('Ďalšie testy – queue and scoring', () => {
  const stratum = (q: Question) => `${weekOf(q)}|${q.type === 'graph_multi' ? 'g' : 't'}`

  it('mixed test of 20: 10 per week, 10 graph / 10 theory, no duplicate IDs, families alternate', () => {
    for (const seed of [1, 7, 42, 999]) {
      const r = buildMixedQueue(ADDITIONAL_QUESTIONS, seed, {}, 20, { shuffle: true, stratum })
      const qs = r.ids.map((id) => getQuestion(id)!)
      expect(new Set(r.ids).size).toBe(20)
      expect(qs.filter((q) => weekOf(q) === 2)).toHaveLength(10)
      expect(qs.filter((q) => q.type === 'graph_multi')).toHaveLength(10)
      expect(countAdjacentRepeats(r.ids, getQuestion)).toBe(0)
    }
  })

  it('full mixed set (80) is reproducible from the seed and alternates graph / theory / true_false', () => {
    const a = buildMixedQueue(ADDITIONAL_QUESTIONS, 5, {}, undefined, { shuffle: true })
    const b = buildMixedQueue(ADDITIONAL_QUESTIONS, 5, {}, undefined, { shuffle: true })
    expect(a.ids).toEqual(b.ids)
    expect(a.ids).toHaveLength(80)
    expect(a.forcedRepeats).toBe(0)
    expect(new Set(a.ids.map((id) => familyOf(getQuestion(id)!.type)))).toEqual(new Set(['graph_multi', 'theory', 'true_false']))
  })

  it('graph-only filter keeps every graph question (repeats are unavoidable, nothing is dropped)', () => {
    const r = buildMixedQueue(ADDITIONAL_QUESTIONS, 3, { types: ['graph_multi'] }, undefined, { shuffle: true })
    expect(r.ids).toHaveLength(40)
    expect(r.forcedRepeats).toBe(39)
  })

  it('select_false: correctOptionIds are the false statements to tick – exact set match, not inverted', () => {
    const q = ADDITIONAL_QUESTIONS.find((x) => x.type === 'theory_multi' && x.instruction === 'select_false') as ChoiceQuestion
    const exact = scoreQuestion(q, { kind: 'choice', selected: [...q.correctOptionIds] }, 'strict')
    expect(exact.fullyCorrect).toBe(true)
    const inverted = q.options.map((o) => o.id).filter((id) => !q.correctOptionIds.includes(id))
    expect(scoreQuestion(q, { kind: 'choice', selected: inverted }, 'strict').fullyCorrect).toBe(false)
    expect(scoreQuestion(q, { kind: 'choice', selected: [] }, 'strict').status).toBe('unanswered')
  })
})

describe('Ďalšie testy – storage', () => {
  const attempt = (questionId: string): AttemptRecord => ({
    attemptId: `a-${questionId}`,
    questionId,
    sessionId: 's',
    mode: 'practice',
    answer: { kind: 'choice', selected: ['o1'] },
    score: 1,
    fullyCorrect: true,
    status: 'correct',
    answeredAt: 1,
    scoringMode: 'strict',
  })

  it('category reset removes only Ďalšie testy history and keeps saved questions and other categories', () => {
    const state: StudyState = {
      saved: { 'w02-extra-001': 1, 'w01-001': 2 },
      attempts: [attempt('w01-001'), attempt('w02-gk-001'), attempt('w02-extra-001')],
      settings: DEFAULT_SETTINGS,
      active: null,
    }
    const next = reducer(state, { type: 'resetQuestions', questionIds: ADDITIONAL_QUESTIONS.map((q) => q.id), dropActiveSource: 'additional' })
    expect(next.attempts.map((a) => a.questionId)).toEqual(['w01-001', 'w02-gk-001'])
    expect(next.saved).toEqual(state.saved)
  })
})

describe('Ďalšie testy – UI', () => {
  it('navigation item and overview with Week 2, Week 3 and the mixed test', () => {
    localStorage.clear()
    renderApp('#/additional-tests')
    expect(screen.getAllByRole('link', { name: /Ďalšie testy/ }).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Ďalšie testy', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Week 2 – Výber príznakov/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Week 3 – Regularizácia/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Zmiešaný test Week 2 \+ Week 3/ })).toBeInTheDocument()
  })

  it('learning mode (Week 2, graphs only) starts from this bank, evaluates immediately and tags attempts', () => {
    localStorage.clear()
    renderApp('#/additional-tests/2?kind=graph')
    fireEvent.click(screen.getByRole('button', { name: /Začať učenie \(20 otázok\)/ }))
    const active = stored<{ source: unknown; order: string[] }>('active')!
    expect(active.source).toEqual({ kind: 'additional', scope: '2' })
    expect(active.order).toHaveLength(20)
    expect(active.order.every((id) => getQuestion(id)!.type === 'graph_multi' && id.startsWith('w02-extra-'))).toBe(true)
    expect(window.location.hash).toBe('#/practice/additional')

    fireEvent.click(screen.getAllByRole('checkbox')[0])
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByText('Vysvetlenie odpovede')).toBeInTheDocument()
    const attempts = stored<AttemptRecord[]>('attempts')!
    expect(attempts.at(-1)).toMatchObject({ questionId: active.order[0], bank: 'additional', scope: '2' })
  })

  it('Week 1 has no Ďalšie testy (nothing invented)', () => {
    localStorage.clear()
    renderApp('#/additional-tests/1')
    expect(screen.getByText(/Pre tento výber nie sú Ďalšie testy/)).toBeInTheDocument()
  })

  it('week detail shows a subtle link to Ďalšie testy for Week 3', () => {
    localStorage.clear()
    renderApp('#/week/3')
    expect(screen.getAllByRole('link', { name: /Ďalšie testy/ }).some((a) => a.getAttribute('href') === '#/additional-tests/3')).toBe(true)
  })
})
