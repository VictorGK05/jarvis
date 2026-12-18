import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRepos } from '../data'
import { createExecutor, type Reply } from '../brain/executor'
import { askerFor, loadAiConfig } from '../ai'
import { hasRecognition, listen, type Listener, type ListenError } from '../voice/recognition'
import { hasSynthesis, speak, stopSpeaking } from '../voice/synthesis'
import { useJarvis } from './jarvisState'
import { saveFile } from '../lib/download'

export interface ChatLine { id: number; from: 'vic' | 'jarvis'; text: string; suggestions?: string[]; ai?: boolean }

interface Brain {
  log: ChatLine[]
  busy: boolean
  /** trimite o comandă (scrisă sau dictată) */
  send: (text: string) => Promise<Reply | undefined>
  /** microfon disponibil în acest browser */
  canListen: boolean
  listening: boolean
  /** ce se aude până acum (text provizoriu) */
  interim: string
  toggleListening: () => void
}

const Ctx = createContext<Brain | null>(null)
let seq = 0

const LISTEN_ERRORS: Record<ListenError, string> = {
  permisiune: 'Am nevoie de permisiunea microfonului, domnule. O puteți activa din setările browserului.',
  'fara-sunet': 'Nu am auzit nimic. Încercăm din nou?',
  retea: 'Recunoașterea vocală are nevoie de internet în acest browser.',
  altceva: 'Microfonul nu a pornit. Puteți scrie comanda.',
}

/** Leagă „creierul” de UI: conversație, voce, animația reactorului, navigare. */
export function BrainProvider({ children }: { children: ReactNode }) {
  const repos = useRepos()
  const navigate = useNavigate()
  const { setReactor } = useJarvis()
  // configurația AI e citită la fiecare comandă (cheia stă doar pe acest dispozitiv)
  const executor = useMemo(() => createExecutor(repos, { ai: () => askerFor(loadAiConfig()) }), [repos])
  const [log, setLog] = useState<ChatLine[]>([])
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const listener = useRef<Listener | undefined>(undefined)
  const canListen = useMemo(() => hasRecognition(), [])

  const addLine = (line: Omit<ChatLine, 'id'>) => setLog((l) => [...l, { ...line, id: ++seq }].slice(-20))

  /** Jarvis răspunde: text în chat + voce (dacă e pornită în setări). */
  const respond = useCallback(async (reply: Reply, spoken: boolean) => {
    addLine({ from: 'jarvis', text: reply.text, suggestions: reply.suggestions, ai: reply.ai })
    if (reply.download) saveFile(reply.download.data, reply.download.filename, reply.download.mime)
    if (reply.navigate) setTimeout(() => navigate(reply.navigate!), 700)
    const s = await repos.settings.get()
    // vorbim mereu când comanda a fost vorbită; la text, doar dacă vocea e pornită
    if (hasSynthesis() && s.voiceOn && spoken) {
      setReactor('speaking')
      await speak(reply.text, { rate: s.voiceRate })
      setReactor('idle')
    } else {
      setReactor('speaking')
      setTimeout(() => setReactor('idle'), Math.min(4000, 800 + reply.text.length * 25))
    }
  }, [navigate, repos, setReactor])

  const run = useCallback(async (text: string, spoken: boolean) => {
    const clean = text.trim()
    if (!clean) return
    stopSpeaking()
    addLine({ from: 'vic', text: clean })
    setBusy(true)
    try {
      const reply = await executor.handle(clean)
      void respond(reply, spoken)
      return reply
    } catch (e) {
      console.error(e)
      addLine({ from: 'jarvis', text: 'Am întâmpinat o eroare internă. Jenant, dar adevărat.' })
    } finally {
      setBusy(false)
    }
  }, [executor, respond])

  const send = useCallback((text: string) => run(text, false), [run])

  const toggleListening = useCallback(() => {
    if (listener.current) { listener.current.stop(); return }
    stopSpeaking()
    setInterim('')
    const l = listen({
      onInterim: setInterim,
      onFinal: (t) => { setInterim(''); void run(t, true) },
      onError: (e) => addLine({ from: 'jarvis', text: LISTEN_ERRORS[e] }),
      onEnd: () => { listener.current = undefined; setListening(false); setInterim(''); setReactor('idle') },
    })
    if (l) { listener.current = l; setListening(true); setReactor('listening') }
  }, [run, setReactor])

  return (
    <Ctx.Provider value={{ log, busy, send, canListen, listening, interim, toggleListening }}>
      {children}
    </Ctx.Provider>
  )
}

export function useBrain(): Brain {
  const v = useContext(Ctx)
  if (!v) throw new Error('useBrain trebuie folosit în BrainProvider')
  return v
}
