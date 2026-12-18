import { useEffect, useState } from 'react'
import { csgReady, loadCsg } from '../../design/csg'

/** Încarcă motorul 3D pentru modelele libere doar când e nevoie; `true` când e gata. */
export function useCsgReady(needed: boolean): boolean | 'error' {
  const [ready, setReady] = useState<boolean | 'error'>(csgReady())
  useEffect(() => {
    if (!needed || ready === true) return
    let alive = true
    loadCsg().then(() => alive && setReady(true), (e) => { console.error(e); if (alive) setReady('error') })
    return () => { alive = false }
  }, [needed, ready])
  return ready
}
