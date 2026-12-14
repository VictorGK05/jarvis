import { createContext, useContext, useState, type ReactNode } from 'react'
import type { ReactorState } from '../ui/Reactor'

/** Starea globală a reactorului (ascultă / vorbește), folosită de butonul de microfon și pagina principală. */
interface JarvisState { reactor: ReactorState; setReactor: (s: ReactorState) => void }
const Ctx = createContext<JarvisState | null>(null)

export function JarvisProvider({ children }: { children: ReactNode }) {
  const [reactor, setReactor] = useState<ReactorState>('idle')
  return <Ctx.Provider value={{ reactor, setReactor }}>{children}</Ctx.Provider>
}

export function useJarvis(): JarvisState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useJarvis trebuie folosit în JarvisProvider')
  return v
}
