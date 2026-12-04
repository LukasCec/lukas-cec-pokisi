import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from '../app/StoreProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { createSession, sessionPath, type CreateSessionParams } from '../lib/session'
import { randomId, randomSeed } from '../lib/rng'

export type StartParams = Omit<CreateSessionParams, 'id' | 'now' | 'seed' | 'settings'> & {
  settings?: Partial<CreateSessionParams['settings']>
}

/**
 * Starts a new session (new seed/order, empty answers). Asks for confirmation
 * before replacing an unfinished one. Returns the dialog element to render.
 */
export function useStartSession(): { start: (p: StartParams) => void; dialog: ReactNode; error: string | null } {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [pending, setPending] = useState<StartParams | null>(null)
  const [error, setError] = useState<string | null>(null)

  const doStart = (p: StartParams) => {
    const session = createSession({
      ...p,
      id: randomId('s'),
      now: Date.now(),
      seed: randomSeed(),
      settings: {
        shuffleQuestions: state.settings.shuffleQuestions,
        shuffleOptions: state.settings.shuffleOptions,
        scoringMode: state.settings.scoringMode,
        ...p.settings,
      },
    })
    if (!session) {
      setError('Výberu nezodpovedá žiadna otázka.')
      return
    }
    setError(null)
    dispatch({ type: 'startSession', session })
    navigate(sessionPath(session))
  }

  const active = state.active
  const unfinished =
    active && (active.mode === 'test' ? active.submittedAt === null : Object.keys(active.evaluated).length < active.order.length)

  const start = (p: StartParams) => {
    if (unfinished) setPending(p)
    else doStart(p)
  }

  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      title="Začať nový pokus?"
      confirmLabel="Začať nový"
      onCancel={() => setPending(null)}
      onConfirm={() => {
        const p = pending
        setPending(null)
        if (p) doStart(p)
      }}
    >
      Máš rozpracovaný pokus „{active?.label}“. Nový pokus ho nahradí. Už odovzdané výsledky zostanú v histórii.
    </ConfirmDialog>
  )
  return { start, dialog, error }
}
