import { ArrowRight, BookmarkCheck, CheckCircle2, Clock, ListChecks, PlayCircle, Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { buttonClass } from '../components/ui/Button'
import { Panel, ProgressBar } from '../components/ui/Panel'
import { ALL_QUESTIONS, WEEKS } from '../data/registry'
import { useLastAttempts } from '../hooks/useStudy'
import { sessionPath } from '../lib/session'
import { formatPercent, progressStats } from '../lib/stats'

function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint?: string }) {
  return (
    <Panel className="flex items-start gap-3 !p-4">
      <div className="rounded-lg bg-slate-100 p-2 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
    </Panel>
  )
}

export function Dashboard() {
  const { state } = useStore()
  const last = useLastAttempts()
  const allIds = ALL_QUESTIONS.map((q) => q.id)
  const stats = progressStats(allIds, state.attempts, last)
  const savedCount = Object.keys(state.saved).filter((id) => allIds.includes(id)).length
  const active = state.active
  const activeDone = active ? (active.mode === 'test' ? active.submittedAt !== null : Object.keys(active.evaluated).length >= active.order.length) : false

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Pokročilé inteligentné systémy v informatike</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">POK-ISI Study Lab</h1>
        <p className="mt-2 max-w-3xl text-slate-600 dark:text-slate-400">
          Tréning na opravný zápočet: čítanie Python kódu bez spustenia, dopĺňanie argumentov priamo v kóde, výpočty rozmerov, grafy
          a negované tvrdenia. Súkromná študijná pomôcka s autorskými otázkami – nie oficiálny Moodle ani skutočný test.
        </p>
        {active && (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-indigo-900 dark:bg-indigo-950/50">
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {activeDone ? 'Posledný pokus' : 'Rozpracovaný pokus'}: {active.label}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {active.mode === 'test' ? 'Simulácia testu' : 'Tréning'} · otázka {active.currentIndex + 1} / {active.order.length}
                {active.mode === 'practice' && ` · vyhodnotené ${Object.keys(active.evaluated).length}`}
                {active.mode === 'test' && active.submittedAt !== null && ' · odovzdané'}
              </p>
            </div>
            <Link to={sessionPath(active)} className={buttonClass('primary', 'shrink-0')}>
              <PlayCircle aria-hidden className="h-5 w-5" />
              {activeDone ? 'Zobraziť výsledky' : 'Pokračovať'}
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="progress-h">
        <h2 id="progress-h" className="mb-3 text-lg font-semibold">
          Súhrn pokroku
        </h2>
        <div className="anim-stagger grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat icon={<ListChecks aria-hidden className="h-5 w-5" />} label="Otázok v banke" value={String(stats.total)} />
          <Stat
            icon={<Target aria-hidden className="h-5 w-5" />}
            label="Pokrytie (zodpovedané)"
            value={`${stats.answered} / ${stats.total}`}
            hint="unikátne otázky aspoň raz"
          />
          <Stat
            icon={<CheckCircle2 aria-hidden className="h-5 w-5" />}
            label="Zvládnuté"
            value={String(stats.mastered)}
            hint="posledná odpoveď úplne správna"
          />
          <Stat
            icon={<Clock aria-hidden className="h-5 w-5" />}
            label="Úspešnosť posledných"
            value={formatPercent(stats.recentSuccess)}
            hint={stats.recentCount ? `z ${stats.recentCount} posledných odpovedí` : 'zatiaľ žiadne odpovede'}
          />
          <Stat icon={<BookmarkCheck aria-hidden className="h-5 w-5" />} label="Uložené" value={String(savedCount)} />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Pokrytie učiva a úspešnosť sú oddelené – nezodpovedané otázky sa nepočítajú ako nesprávne.
        </p>
      </section>

      <section aria-labelledby="weeks-h">
        <h2 id="weeks-h" className="mb-3 text-lg font-semibold">
          Týždne
        </h2>
        <ul className="anim-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {WEEKS.map((w) => {
            const ws = progressStats(
              w.questions.map((q) => q.id),
              state.attempts,
              last,
            )
            return (
              <li key={w.id}>
                <Link
                  to={`/week/${w.id}`}
                  className="flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Week {w.week}</p>
                      <p className="font-semibold">{w.title}</p>
                    </div>
                    <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-slate-400" />
                  </div>
                  {w.pending ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">Pripravuje sa – otázky zatiaľ neboli pridané.</p>
                  ) : (
                    <div className="mt-auto space-y-2">
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {w.questions.length} otázok · zodpovedané {ws.answered} · zvládnuté {ws.mastered}
                      </p>
                      <p className="flex flex-wrap gap-1.5 text-xs">
                        {w.hasNotes && <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Poznámky</span>}
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">General Knowledge {w.general.length}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">Exam Practice {w.exam.length}</span>
                        {w.additional.length > 0 && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">Ďalšie testy {w.additional.length}</span>
                        )}
                      </p>
                      <ProgressBar value={(ws.answered / Math.max(1, ws.total)) * 100} label={`Pokrytie Week ${w.week}`} />
                    </div>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
