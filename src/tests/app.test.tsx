import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../app/App'
import { ALL_QUESTIONS, getQuestion } from '../data/registry'
import { createSession } from '../lib/session'
import { KEYS } from '../lib/storage'
import type { AttemptRecord } from '../types/attempt'
import type { ActiveSession } from '../types/session'

const renderApp = (hash = '#/') => {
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
const put = (key: keyof typeof KEYS, data: unknown) => localStorage.setItem(KEYS[key], JSON.stringify({ v: 1, data }))

const makeSession = (over: Partial<ActiveSession> = {}, mode: 'practice' | 'test' = 'practice', minutes: number | null = null) => ({
  ...createSession({
    id: 'sess-1',
    now: Date.now(),
    seed: 42,
    mode,
    source: { kind: 'week', weekId: '1' },
    label: 'Week 1 – test',
    questions: ALL_QUESTIONS,
    filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
    limit: 6,
    settings: { shuffleQuestions: true, shuffleOptions: true, scoringMode: 'strict' },
    timeLimitMinutes: minutes,
  })!,
  ...over,
})

describe('dashboard', () => {
  it('shows week 1 count and "pripravuje sa" weeks without start buttons', () => {
    renderApp('#/')
    expect(screen.getByRole('heading', { name: 'POK-ISI Study Lab', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('128 otázok · zodpovedané 0 · zvládnuté 0')).toBeInTheDocument()
    expect(screen.getAllByText('Pripravuje sa – otázky zatiaľ neboli pridané.')).toHaveLength(6)
  })

  it('empty week page has no start button', () => {
    renderApp('#/week/7')
    expect(screen.getByText('Otázky zatiaľ neboli pridané')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Začať/ })).not.toBeInTheDocument()
  })

  it('corrupted storage does not crash and shows a notice', () => {
    localStorage.setItem(KEYS.attempts, '{{{')
    localStorage.setItem(KEYS.active, '"oops"')
    renderApp('#/')
    expect(screen.getByText(/poškodené/)).toBeInTheDocument()
    expect(screen.getByText('128 otázok · zodpovedané 0 · zvládnuté 0')).toBeInTheDocument()
  })
})

describe('bookmarks', () => {
  it('saves before answering, persists, Saved page opens and removes without losing progress', () => {
    const attempt: AttemptRecord = {
      attemptId: 'old',
      questionId: 'w01-008',
      sessionId: 'x',
      mode: 'practice',
      answer: { kind: 'choice', selected: ['o4'] },
      score: 0,
      fullyCorrect: false,
      status: 'incorrect',
      answeredAt: 1,
      scoringMode: 'strict',
    }
    put('attempts', [attempt])
    const { unmount } = renderApp('#/question/w01-008')
    const btn = screen.getByRole('button', { name: 'Uložiť otázku' })
    expect(btn).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(btn)
    expect(screen.getByRole('button', { name: 'Odstrániť z uložených' })).toHaveAttribute('aria-pressed', 'true')
    expect(Object.keys(stored<Record<string, number>>('saved')!)).toEqual(['w01-008'])
    unmount()

    // "reload"
    renderApp('#/saved')
    expect(screen.getByText(/1 uložených naprieč týždňami/)).toBeInTheDocument()
    const item = screen.getByText(/Čo vypíše kód pre tieto group ID/).closest('li')!
    expect(within(item).getByText(/Posledný výsledok/)).toBeInTheDocument()
    expect(within(item).getByRole('link', { name: /Otvoriť otázku/ })).toHaveAttribute('href', '#/question/w01-008')
    fireEvent.click(within(item).getByRole('button', { name: /Odstrániť z uložených/ }))
    expect(screen.getByText('Zatiaľ nemáš uložené otázky')).toBeInTheDocument()
    expect(stored<AttemptRecord[]>('attempts')).toHaveLength(1)
  })

  it('bookmark works after answering too, and the standalone question starts clean', () => {
    renderApp('#/question/w01-010')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('radio')[0])
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    expect(screen.getByRole('status')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Uložiť otázku' }))
    expect(stored<Record<string, number>>('saved')).toHaveProperty('w01-010')
    expect(stored<AttemptRecord[]>('attempts')).toHaveLength(1)
  })

  it('"Trénovať uložené" creates a clean session from saved IDs', () => {
    put('saved', { 'w01-001': 1, 'w01-004': 2, 'w01-005': 3 })
    renderApp('#/saved')
    fireEvent.click(screen.getByRole('button', { name: /Trénovať uložené \(3\)/ }))
    const active = stored<ActiveSession>('active')!
    expect(active.order.sort()).toEqual(['w01-001', 'w01-004', 'w01-005'])
    expect(active.drafts).toEqual({})
    expect(active.evaluated).toEqual({})
    expect(window.location.hash).toBe('#/practice/saved')
    expect(screen.queryByText('Vysvetlenie odpovede')).not.toBeInTheDocument()
  })
})

describe('practice session', () => {
  it('reload restores order, index and draft; evaluation stored exactly once (StrictMode)', () => {
    const s = makeSession({ currentIndex: 2 })
    const q = getQuestion(s.order[2])!
    const draft =
      q.type === 'code_fill'
        ? { kind: 'fill' as const, values: { [q.blanks[0].id]: q.blanks[0].correctOptionId } }
        : q.type === 'short_answer'
          ? { kind: 'short' as const, values: { [q.fields[0].id]: '1' } }
          : { kind: 'choice' as const, selected: [q.options[0].id] }
    put('active', { ...s, drafts: { [q.id]: draft } })
    renderApp('#/practice/1')
    expect(screen.getByText('Otázka 3 / 6')).toBeInTheDocument()
    expect(screen.getByText(q.prompt)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Vyhodnotiť' }))
    const confirm = screen.queryByRole('button', { name: 'Vyhodnotiť aj tak' })
    if (confirm) fireEvent.click(confirm)
    expect(screen.getByText('Vysvetlenie odpovede')).toBeInTheDocument()
    expect(stored<AttemptRecord[]>('attempts')).toHaveLength(1)
    // explanation toggling does not change stats
    fireEvent.click(screen.getByRole('button', { name: 'Vysvetlenie odpovede' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vysvetlenie odpovede' }))
    expect(stored<AttemptRecord[]>('attempts')).toHaveLength(1)
    // retry → clean attempt, no solution
    fireEvent.click(screen.getByRole('button', { name: /Skúsiť znova/ }))
    expect(screen.queryByText('Vysvetlenie odpovede')).not.toBeInTheDocument()
    expect(stored<ActiveSession>('active')!.drafts[q.id]).toBeUndefined()
    expect(stored<AttemptRecord[]>('attempts')).toHaveLength(1)
  })

  it('review queue follows the last answer', () => {
    const base: Omit<AttemptRecord, 'attemptId' | 'answeredAt' | 'fullyCorrect' | 'score' | 'status'> = {
      questionId: 'w01-010',
      sessionId: 'x',
      mode: 'practice',
      answer: { kind: 'choice', selected: ['o2'] },
      scoringMode: 'strict',
    }
    put('attempts', [
      { ...base, attemptId: 'a', answeredAt: 1, fullyCorrect: false, score: 0, status: 'incorrect' },
      { ...base, questionId: 'w01-019', attemptId: 'b', answeredAt: 2, fullyCorrect: false, score: 0, status: 'incorrect' },
      { ...base, attemptId: 'c', answeredAt: 3, fullyCorrect: true, score: 1, status: 'correct', answer: { kind: 'choice', selected: ['o1'] } },
    ])
    renderApp('#/review')
    expect(screen.getByRole('tab', { name: /Chybné \/ čiastočné \(1\)/ })).toBeInTheDocument()
    expect(screen.getByText(/make_pipeline\(StandardScaler\(\), LogisticRegression\(\)\)/)).toBeInTheDocument()
    expect(screen.queryByText(/Ak StandardScaler fitujeme na tréningu/)).not.toBeInTheDocument()
  })
})

describe('test simulation', () => {
  it('no solutions before submit; submit confirms unanswered count; summary after; double submit is single', () => {
    put('active', makeSession({}, 'test'))
    renderApp('#/practice/1')
    expect(screen.getByText('Simulácia testu')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vyhodnotiť' })).not.toBeInTheDocument()
    expect(screen.queryByText('Vysvetlenie odpovede')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Označiť na neskôr|Na neskôr/ }))
    expect(stored<ActiveSession>('active')!.flags).toHaveLength(1)
    fireEvent.click(screen.getAllByRole('button', { name: /Odovzdať test/ })[0])
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Nezodpovedaných otázok: 6 z 6')
    fireEvent.click(screen.getByRole('button', { name: 'Odovzdať' }))
    expect(screen.getByText('Výsledok simulácie')).toBeInTheDocument()
    expect(screen.getByText('Nezodpovedané: 6')).toBeInTheDocument()
    expect(stored<ActiveSession>('active')!.submittedAt).not.toBeNull()
    expect(stored<AttemptRecord[]>('attempts') ?? []).toHaveLength(0) // unanswered are not stored as wrong
  })

  it('timer: deadline from timestamp survives reload and auto-submits exactly once', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    try {
      const now = Date.now()
      const s = makeSession({ deadline: now + 5_000, startedAt: now }, 'test', 1)
      const q = getQuestion(s.order[0])!
      const answer =
        q.type === 'code_fill'
          ? { kind: 'fill' as const, values: { [q.blanks[0].id]: q.blanks[0].correctOptionId } }
          : q.type === 'short_answer'
            ? { kind: 'short' as const, values: { [q.fields[0].id]: '1' } }
            : { kind: 'choice' as const, selected: [q.options[0].id] }
      put('active', { ...s, drafts: { [q.id]: answer } })
      renderApp('#/practice/1')
      expect(screen.getByRole('timer')).toHaveTextContent('00:05')
      act(() => {
        vi.advanceTimersByTime(6_000)
      })
      expect(screen.getByText('Výsledok simulácie')).toBeInTheDocument()
      const attempts = stored<AttemptRecord[]>('attempts')!
      expect(attempts).toHaveLength(1)
      act(() => {
        vi.advanceTimersByTime(5_000)
      })
      expect(stored<AttemptRecord[]>('attempts')).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('expired deadline at load submits immediately', () => {
    put('active', makeSession({ deadline: Date.now() - 1000 }, 'test', 1))
    renderApp('#/practice/1')
    expect(screen.getByText('Výsledok simulácie')).toBeInTheDocument()
  })
})
