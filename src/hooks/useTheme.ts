import { useEffect } from 'react'
import type { Theme } from '../types/session'

/** Applies the theme class to <html>; follows the OS setting in "system" mode. */
export function useApplyTheme(theme: Theme): void {
  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && !!mq?.matches))
    apply()
    if (theme !== 'system' || !mq) return
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}
