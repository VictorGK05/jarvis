import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Repos } from './repos'
import { createLocalRepos, openLocalDB } from './local'
import { seedIfNeeded } from './seed'

/**
 * Punctul unic de acces la date. Componentele folosesc useRepos() / useLive(),
 * niciodată Dexie sau Firestore direct.
 */
const ReposCtx = createContext<Repos | null>(null)

export function ReposProvider({ children, repos }: { children: ReactNode; repos?: Repos }) {
  const [value, setValue] = useState<Repos | undefined>(repos)
  useEffect(() => {
    if (value) return
    openLocalDB().then((db) => setValue(createLocalRepos(db)))
  }, [value])
  useEffect(() => {
    if (value) seedIfNeeded(value).catch((e) => console.error('Seed eșuat', e))
  }, [value])
  if (!value) return null
  return <ReposCtx.Provider value={value}>{children}</ReposCtx.Provider>
}

export function useRepos(): Repos {
  const r = useContext(ReposCtx)
  if (!r) throw new Error('useRepos trebuie folosit în ReposProvider')
  return r
}

/** Date live dintr-un repo: `const tasks = useLive(r => r.tasks)` → undefined cât se încarcă. */
export function useLive<T>(pick: (r: Repos) => { watch(cb: (v: T) => void): () => void }): T | undefined {
  const repos = useRepos()
  const [value, setValue] = useState<T>()
  const source = pick(repos)
  useEffect(() => source.watch(setValue), [source])
  return value
}
