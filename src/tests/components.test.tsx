import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { QuestionCard } from '../components/quiz/QuestionCard'
import { getQuestion } from '../data/registry'
import { scoreQuestion } from '../lib/scoring'
import type { Answer, QuestionResult } from '../types/attempt'
import type { CodeFillQuestion, Question } from '../types/question'

/** Minimal practice harness: answer → "Vyhodnotiť" → locked result. */
function Harness({ question, wrap = false }: { question: Question; wrap?: boolean }) {
  const [answer, setAnswer] = useState<Answer | undefined>()
  const [result, setResult] = useState<QuestionResult | null>(null)
  return (
    <div>
      <QuestionCard question={question} answer={answer} onChange={setAnswer} locked={!!result} result={result} wrapCode={wrap} />
      <button onClick={() => setResult(scoreQuestion(question, answer, 'strict'))}>Vyhodnotiť</button>
    </div>
  )
}

const pick = (select: HTMLElement, text: string) => {
  const opt = within(select).getByRole('option', { name: text }) as HTMLOptionElement
  fireEvent.change(select, { target: { value: opt.value } })
}

describe('code_fill inline dropdowns', () => {
  const q = getQuestion('w01-004') as CodeFillQuestion

  it('renders one real <select> per blank exactly inside its code line, no raw {{bN}}', () => {
    const { container } = render(<Harness question={q} />)
    const selects = screen.getAllByRole('combobox')
    expect(selects).toHaveLength(q.blanks.length)
    expect(container.textContent).not.toMatch(/\{\{b\d+\}\}/)
    // line 1: "cv = TimeSeriesSplit(<select b1>, gap=2)"
    const line1 = container.querySelector('[data-line="1"]')!
    expect(within(line1 as HTMLElement).getByRole('combobox', { name: /Medzera 1 \(b1\), riadok 1/ })).toBeInTheDocument()
    expect(line1.textContent).toContain('cv = TimeSeriesSplit(')
    expect(line1.textContent).toContain(', gap=2)')
    // line 4 has two blanks, in order b3 < b4
    const line4 = container.querySelector('[data-line="4"]') as HTMLElement
    const inLine4 = within(line4).getAllByRole('combobox')
    expect(inLine4.map((s) => s.getAttribute('aria-label'))).toEqual(['Medzera 3 (b3), riadok 4', 'Medzera 4 (b4), riadok 4'])
    expect(line4.textContent).toMatch(/assert.*<.*/)
    // unselected state
    for (const s of selects) expect((s as HTMLSelectElement).selectedOptions[0].textContent).toBe('Vyber…')
    // options contain exact argument spelling
    expect(within(selects[0]).getByRole('option', { name: 'n_splits=5' })).toBeInTheDocument()
  })

  it('evaluates each blank separately, locks selects and shows correct code only after submission', () => {
    render(<Harness question={q} />)
    expect(screen.queryByText('Správne doplnený kód')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Kopírovať správny kód/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Kopírovať môj kód/ })).toBeInTheDocument()
    const s = screen.getAllByRole('combobox')
    pick(s[0], 'n_splits=5')
    pick(s[1], 'split')
    pick(s[2], 'tr.max()')
    pick(s[3], 'te.max()') // wrong
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('3/6 (50 %)')
    for (const sel of screen.getAllByRole('combobox')) expect(sel).toBeDisabled()
    expect(screen.getByText('Správne doplnený kód')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Kopírovať správny kód/ })).toBeInTheDocument()
    const region = screen.getByRole('region', { name: 'Správne doplnený Python kód' })
    expect(region.textContent).toContain('TimeSeriesSplit(n_splits=5, gap=2)')
    expect(region.textContent).toContain('assert tr.max() < te.min()')
    expect(region.textContent).not.toMatch(/\{\{b\d+\}\}/)
    expect(screen.getByText('Medzera 4: nesprávne')).toBeInTheDocument()
    expect(screen.getByText('Medzera 5: nevyplnené')).toBeInTheDocument()
  })

  it('4 blanks with 3 correct shows 3/4 and 75 %', () => {
    const four: CodeFillQuestion = { ...q, id: 'tmp', code: 'x({{b1}}, {{b2}})\ny({{b3}}, {{b4}})', blanks: q.blanks.slice(0, 4) }
    render(<Harness question={four} />)
    const s = screen.getAllByRole('combobox')
    pick(s[0], 'n_splits=5')
    pick(s[1], 'split')
    pick(s[2], 'tr.max()')
    pick(s[3], 'len(te)')
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('Čiastočne správne – 3/4 (75 %)')
  })

  it('long code on mobile scrolls inside its own panel (no page overflow class)', () => {
    const { container } = render(<Harness question={getQuestion('w01-020')!} />)
    const panel = container.querySelector('.code-panel') as HTMLElement
    expect(panel.className).toContain('overflow-x-auto')
    expect(panel.className).toContain('max-w-full')
  })

  it('wrap mode keeps indentation via hanging indent', () => {
    const { container } = render(<Harness question={q} wrap />)
    const line4code = container.querySelector('[data-line="4"] code') as HTMLElement
    expect(line4code.style.paddingLeft).toBe('4ch')
    expect(line4code.className).toContain('whitespace-pre-wrap')
  })
})

describe('choice questions', () => {
  it('multi select_false highlights the instruction, not the answer; clear verdict wording', () => {
    const q = getQuestion('w01-014')!
    const { container } = render(<Harness question={q} />)
    expect(screen.getByText(/Pokyn: označ/)).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(5)
    // nothing reveals correctness before submission
    expect(container.innerHTML).not.toMatch(/Správna odpoveď|Tvoja voľba|chýba tvoje označenie/)
    fireEvent.click(screen.getByRole('checkbox', { name: /Outer test sa môže použiť/ })) // o2 (should be marked)
    fireEvent.click(screen.getByRole('checkbox', { name: /Inner CV vyberá/ })) // o1 (true → should NOT be marked)
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('Nie úplne správne')
    expect(screen.getAllByText(/Nesprávna – nemal si ju označiť/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Správne – označil si/).length).toBeGreaterThan(0)
    expect(screen.getByText('Správna odpoveď:')).toBeInTheDocument()
    for (const c of screen.getAllByRole('checkbox')) expect(c).toBeDisabled()
  })

  it('true_false renders two radios from JSON', () => {
    render(<Harness question={getQuestion('w01-005')!} />)
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual(['o1', 'o2'])
    fireEvent.click(screen.getByRole('radio', { name: /Nepravda/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('Správne')
  })

  it('code_single shows code and evaluates', () => {
    render(<Harness question={getQuestion('w01-008')!} />)
    expect(screen.getByRole('region', { name: 'Python kód' }).textContent).toContain('print(len(set(g_train) & set(g_test)))')
    // option o4 has the text "1" – a wrong answer
    fireEvent.click(screen.getAllByRole('radio').find((r) => (r as HTMLInputElement).value === 'o4')!)
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('Nesprávne')
  })

  it('unanswered question is not correct', () => {
    render(<Harness question={getQuestion('w01-011')!} />)
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('Nezodpovedané')
  })
})

describe('short_answer', () => {
  it('separate fields, shape normalisation, per-field result', () => {
    render(<Harness question={getQuestion('w01-003')!} />)
    fireEvent.change(screen.getByLabelText('df.shape'), { target: { value: '(331, 12)' } })
    fireEvent.change(screen.getByLabelText('X_test.shape'), { target: { value: '83,10' } })
    fireEvent.change(screen.getByLabelText('X_train.shape'), { target: { value: 'abc' } })
    expect(screen.getByText(/Zadaj tvar/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('y_test.shape'), { target: { value: '(83,)' } })
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toHaveTextContent('3/4 (75 %)')
    expect(screen.getByText('(248, 10)')).toBeInTheDocument()
  })
})

describe('graph_multi', () => {
  it('renders a chart from JSON with an accessible value table', () => {
    render(<Harness question={getQuestion('w01-006')!} />)
    expect(screen.getByText(/Stĺpcový graf: os x „Metrika“/)).toBeInTheDocument()
    expect(screen.getByText('Výsledky experimentu Parkinsons.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Zobraziť tabuľku hodnôt/ }))
    const table = screen.getByRole('table')
    expect(within(table).getByText('Balanced Accuracy')).toBeInTheDocument()
    expect(within(table).getByText('0,43878')).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })
})
