import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRepos } from '../data'
import { createExecutor, type Reply } from '../brain/executor'
import { useJarvis } from './jarvisState'

export interface ChatLine { id: number; from: 'vic' | 'jarvis'; text: string; suggestions?: string[] }

interface Brain {
  log: ChatLine[]
  busy: boolean
  /** trimite o comandă (scrisă sau dictată) */
  send: (text: string) => Promise<Reply | undefined>
}

const Ctx = createContext<Brain | null>(null)
let seq = 0

/** Leagă „creierul” de UI: istoric conversație, animația reactorului, navigare. */
export function BrainProvider({ children }: { children: ReactNode }) {
  const repos = useRepos()
  const navigate = useNavigate()
  const { setReactor } = useJarvis()
  const executor = useMemo(() => createExecutor(repos), [repos])
  const [log, setLog] = useState<ChatLine[]>([])
  const [busy, setBusy] = useState(false)

  const send = useCallback(async (text: string) => {
    const clean = text.trim()
    if (!clean) return
    setLog((l) => [...l, { id: ++seq, from: 'vic' as const, text: clean }].slice(-20))
    setBusy(true)
    try {
      const reply = await executor.handle(clean)
      setLog((l) => [...l, { id: ++seq, from: 'jarvis' as const, text: reply.text, suggestions: reply.suggestions }].slice(-20))
      setReactor('speaking')
      setTimeout(() => setReactor('idle'), Math.min(4000, 800 + reply.text.length * 25))
      if (reply.navigate) setTimeout(() => navigate(reply.navigate!), 700)
      return reply
    } catch (e) {
      console.error(e)
      setLog((l) => [...l, { id: ++seq, from: 'jarvis' as const, text: 'Am întâmpinat o eroare internă. Jenant, dar adevărat.' }])
    } finally {
      setBusy(false)
    }
  }, [executor, navigate, setReactor])

  return <Ctx.Provider value={{ log, busy, send }}>{children}</Ctx.Provider>
}

export function useBrain(): Brain {
  const v = useContext(Ctx)
  if (!v) throw new Error('useBrain trebuie folosit în BrainProvider')
  return v
}
