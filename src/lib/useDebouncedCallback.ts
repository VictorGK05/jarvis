import { useCallback, useEffect, useRef } from 'react'

/**
 * Apelează `fn` după `delay` ms de liniște. `flush()` îl rulează imediat (ex. la ieșirea din pagină).
 * Folosit pentru salvarea automată a notițelor.
 */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delay: number) {
  const fnRef = useRef(fn)
  fnRef.current = fn
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<A | undefined>(undefined)

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = undefined
    if (pending.current) {
      const args = pending.current
      pending.current = undefined
      fnRef.current(...args)
    }
  }, [])

  const call = useCallback((...args: A) => {
    pending.current = args
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flush, delay)
  }, [delay, flush])

  // la demontare: salvează ce a rămas nesalvat
  useEffect(() => flush, [flush])

  return { call, flush }
}
