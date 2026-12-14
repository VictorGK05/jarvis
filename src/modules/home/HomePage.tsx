import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { Reactor } from '../../ui/Reactor'
import { Icon } from '../../ui/Icon'
import { useJarvis } from '../../app/jarvisState'
import { formatDateRo, greetingFor } from '../../lib/greeting'

interface Line { from: 'vic' | 'jarvis'; text: string }

// Până la Etapa 3 (parserul), Jarvis răspunde politicos că învață încă.
const PLACEHOLDER_REPLIES = [
  'Notat, domnule. Din păcate, cortexul meu lingvistic se instalează abia în Etapa 3.',
  'Am auzit, Vic. Momentan sunt doar o carcasă foarte elegantă.',
  'Comanda e în coadă. Procesorul de limbaj română sosește curând.',
]

export default function HomePage() {
  const { reactor, setReactor } = useJarvis()
  const [text, setText] = useState('')
  const [log, setLog] = useState<Line[]>([])
  const now = new Date()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    const reply = PLACEHOLDER_REPLIES[Math.floor(Math.random() * PLACEHOLDER_REPLIES.length)]!
    setLog((l): Line[] => [...l, { from: 'vic' as const, text: t }, { from: 'jarvis' as const, text: reply }].slice(-6))
    setText('')
    // scurtă animație „vorbește”
    setReactor('speaking')
    setTimeout(() => setReactor('idle'), 1800)
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center px-4 pt-8 md:pt-14">
      <motion.p className="font-hud text-xs tracking-[0.3em] text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        {formatDateRo(now).toUpperCase()}
      </motion.p>
      <motion.h1 className="hud-title glow mt-2 text-center text-xl md:text-2xl"
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        {greetingFor(now)}, Vic
      </motion.h1>

      <button className="mt-8 rounded-full" aria-label="Reactor"
        onClick={() => setReactor(reactor === 'idle' ? 'listening' : 'idle')}>
        <Reactor state={reactor} size={230} />
      </button>
      <p className="mt-4 h-5 font-hud text-xs tracking-widest text-cyan-dim">
        {reactor === 'listening' ? 'ASCULT…' : reactor === 'speaking' ? 'RĂSPUND…' : 'ÎN AȘTEPTARE'}
      </p>

      <div className="mt-6 w-full space-y-2" aria-live="polite">
        {log.map((l, i) => (
          <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
            className={`rounded-lg px-3 py-2 text-sm ${l.from === 'vic' ? 'ml-10 bg-cyan/10 text-right' : 'hud-panel mr-10'}`}>
            {l.text}
          </motion.p>
        ))}
      </div>

      <form onSubmit={submit} className="hud-panel mt-4 flex w-full items-center gap-2 p-2 transition-colors focus-within:border-cyan/60">
        <input id="command-input" value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Scrie o comandă… ex: ce am azi?" autoComplete="off"
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base text-text placeholder:text-muted focus:outline-none focus-visible:outline-none" />
        <button type="submit" aria-label="Trimite" className="rounded-lg p-2 text-cyan"><Icon name="send" /></button>
      </form>
    </section>
  )
}
