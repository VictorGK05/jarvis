import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Repos } from './repos'
import { createLocalRepos, openLocalDB } from './local'
import { seedIfNeeded } from './seed'
import { CloudManager, loaderFor, type CloudState } from './cloud'
import { readFirebaseConfig } from './firebase/config'

export type { CloudState, CloudStatus } from './cloud'

/**
 * Punctul unic de acces la date. Componentele folosesc useRepos() / useLive() / useCloud(),
 * niciodată Dexie sau Firestore direct.
 */
const ReposCtx = createContext<Repos | null>(null)

export interface Cloud extends Omit<CloudState, 'repos'> {
  available: boolean
  signIn(): Promise<void>
  signOut(): Promise<void>
  resync(): Promise<void>
}
const CloudCtx = createContext<Cloud | null>(null)

const memoryKV = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
const safeKV = () => { try { localStorage.getItem('x'); return localStorage } catch { return memoryKV() } }

export function ReposProvider({ children, repos, manager: injected }: { children: ReactNode; repos?: Repos; manager?: CloudManager }) {
  const [manager, setManager] = useState<CloudManager | undefined>(() => injected ?? (repos ? new CloudManager(repos, null, memoryKV()) : undefined))
  const [state, setState] = useState<CloudState>()
  const [waited, setWaited] = useState(false)

  useEffect(() => {
    if (manager) return
    openLocalDB().then((db) => setManager(new CloudManager(createLocalRepos(db), loaderFor(readFirebaseConfig(import.meta.env)), safeKV())))
  }, [manager])

  useEffect(() => {
    if (!manager) return
    setState(manager.get())
    const unsub = manager.subscribe(setState)
    // proiectele inițiale doar local; în cloud le aduce migrarea
    seedIfNeeded(manager.get().repos).catch((e) => console.error('Seed eșuat', e))
    void manager.start()
    // dacă era conectat, așteptăm puțin autentificarea (evită clipirea local → cloud)
    const t = setTimeout(() => setWaited(true), manager.expectsUser ? 5000 : 0)
    return () => { unsub(); clearTimeout(t) }
  }, [manager])

  if (!manager || !state) return null
  if (manager.expectsUser && !waited && (state.status === 'loading' || state.status === 'migrating')) return null
  const cloud: Cloud = {
    status: state.status, user: state.user, error: state.error, migration: state.migration,
    available: state.status !== 'off',
    signIn: () => manager.signIn(), signOut: () => manager.signOut(), resync: () => manager.resync(),
  }
  return (
    <CloudCtx.Provider value={cloud}>
      <ReposCtx.Provider value={state.repos}>{children}</ReposCtx.Provider>
    </CloudCtx.Provider>
  )
}

export function useRepos(): Repos {
  const r = useContext(ReposCtx)
  if (!r) throw new Error('useRepos trebuie folosit în ReposProvider')
  return r
}

/** Contul Google + sincronizarea în cloud. */
export function useCloud(): Cloud {
  const c = useContext(CloudCtx)
  if (!c) throw new Error('useCloud trebuie folosit în ReposProvider')
  return c
}

/** Date live dintr-un repo: `const tasks = useLive(r => r.tasks)` → undefined cât se încarcă. */
export function useLive<T>(pick: (r: Repos) => { watch(cb: (v: T) => void): () => void }): T | undefined {
  const repos = useRepos()
  const [value, setValue] = useState<T>()
  const source = pick(repos)
  useEffect(() => source.watch(setValue), [source])
  return value
}
