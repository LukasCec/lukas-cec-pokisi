import { useMemo } from 'react'
import { useStore } from '../app/StoreProvider'
import { lastAttempts, type LastAttemptMap } from '../lib/stats'

/** Memoized derived data shared by many pages. */
export function useLastAttempts(): LastAttemptMap {
  const { state } = useStore()
  return useMemo(() => lastAttempts(state.attempts), [state.attempts])
}

export function useIsSaved(questionId: string): boolean {
  const { state } = useStore()
  return state.saved[questionId] !== undefined
}
