import { useSearchParams } from 'react-router'

/** Filter state kept in the URL (?key=a,b) so back/forward and reload restore it. */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()
  const get = (k: K): string[] => (params.get(k) ?? '').split(',').filter(Boolean)
  const getOne = (k: string): string | null => params.get(k)
  const set = (k: string, values: string[] | string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        const v = Array.isArray(values) ? values.join(',') : values
        if (v) next.set(k, v)
        else next.delete(k)
        return next
      },
      { replace: true },
    )
  }
  const toggle = (k: K, value: string) => {
    const cur = get(k)
    set(k, cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value])
  }
  const reset = () => setParams(new URLSearchParams(), { replace: true })
  const active = keys.some((k) => get(k).length > 0)
  return { get, getOne, set, toggle, reset, active }
}
