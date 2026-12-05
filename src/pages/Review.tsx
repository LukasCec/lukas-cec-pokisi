import { PartyPopper, PlayCircle } from 'lucide-react'
import { useLocation } from 'react-router'
import { QuestionListItem } from '../components/quiz/QuestionListItem'
import { Button } from '../components/ui/Button'
import { EmptyState, PageHeader } from '../components/ui/Panel'
import { EVERY_QUESTION, getQuestionWeek } from '../data/registry'
import { useLastAttempts } from '../hooks/useStudy'
import { useStartSession } from '../hooks/useStartSession'
import { useUrlFilters } from '../hooks/useUrlFilters'

export function Review() {
  const last = useLastAttempts()
  const location = useLocation()
  const f = useUrlFilters(['view'] as const)
  const view = f.getOne('view') === 'never' ? 'never' : 'wrong'
  const { start, dialog } = useStartSession()

  const wrong = EVERY_QUESTION.filter((q) => {
    const a = last.get(q.id)
    return a && !a.fullyCorrect
  }).sort((a, b) => (last.get(b.id)!.answeredAt ?? 0) - (last.get(a.id)!.answeredAt ?? 0))
  const never = EVERY_QUESTION.filter((q) => !last.has(q.id))
  const list = view === 'wrong' ? wrong : never

  const train = () =>
    start({
      mode: 'practice',
      source: { kind: 'review' },
      label: view === 'wrong' ? `Na zopakovanie (${list.length})` : `Nikdy nezodpovedané (${list.length})`,
      questions: EVERY_QUESTION,
      filters: { topics: [], types: [], difficulties: [], origins: [], only: 'all' },
      ids: new Set(list.map((q) => q.id)),
    })

  const tab = (v: 'wrong' | 'never', label: string, n: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === v}
      onClick={() => f.set('view', v === 'wrong' ? null : v)}
      className={`min-h-11 rounded-lg px-4 text-sm font-medium ${
        view === v ? 'bg-indigo-600 text-white dark:bg-indigo-500' : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
      }`}
    >
      {label} <span className="tabular-nums">({n})</span>
    </button>
  )

  return (
    <div className="space-y-5">
      {dialog}
      <PageHeader
        title="Na zopakovanie"
        actions={
          list.length > 0 && (
            <Button variant="primary" onClick={train}>
              <PlayCircle aria-hidden className="h-5 w-5" /> Trénovať ({list.length})
            </Button>
          )
        }
      >
        Otázky, ktorých posledná odpoveď bola chybná alebo čiastočná. Po úplne správnej odpovedi v novom pokuse z fronty zmiznú; história
        zostáva.
      </PageHeader>
      <div role="tablist" aria-label="Výber zoznamu" className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        {tab('wrong', 'Chybné / čiastočné', wrong.length)}
        {tab('never', 'Nikdy nezodpovedané', never.length)}
      </div>
      {list.length === 0 ? (
        <EmptyState icon={<PartyPopper className="h-10 w-10" />} title={view === 'wrong' ? 'Nič na zopakovanie' : 'Všetky otázky už boli zodpovedané'}>
          {view === 'wrong'
            ? 'Všetky otázky, na ktoré si odpovedal, máš naposledy úplne správne. Pokračuj v tréningu alebo si spusti simuláciu testu.'
            : 'Na každú otázku z banky máš aspoň jednu odpoveď.'}
        </EmptyState>
      ) : (
        <ul className="anim-stagger space-y-3">
          {list.map((q) => (
            <QuestionListItem key={q.id} question={q} weekNumber={getQuestionWeek(q.id)?.week} last={last.get(q.id)} from={location.pathname + location.search} />
          ))}
        </ul>
      )}
    </div>
  )
}
