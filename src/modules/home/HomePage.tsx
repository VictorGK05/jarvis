import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Reactor } from '../../ui/Reactor'
import { Icon } from '../../ui/Icon'
import { useJarvis } from '../../app/jarvisState'
import { useBrain } from '../../app/brainContext'
import { formatDateRo, greetingFor } from '../../lib/greeting'
import { useLive } from '../../data'
import type { Device, Settings } from '../../data/models'
import { Link } from 'react-router-dom'
import { ago, contextPhrase, getDeviceId, resumeTarget } from '../../lib/device'
import { briefingDue } from '../../brain/briefing'
import { BriefingCard } from '../briefing/BriefingCard'

const HINTS = ['ce am azi', 'adaugă task cumpără filament mâine la 5', 'notează idee pentru Roblox', 'ajutor']

export default function HomePage() {
  const { reactor, setReactor } = useJarvis()
  const { log, busy, send, canListen, listening, interim, toggleListening } = useBrain()
  const [text, setText] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const now = new Date()
  const settings = useLive<Settings>((r) => r.settings)
  const [briefing, setBriefing] = useState<boolean>()
  const devices = useLive<Device[]>((r) => r.devices)
  const resume = devices ? resumeTarget(devices) : undefined
  // la prima deschidere din zi (după ora din setări) briefingul apare singur
  useEffect(() => {
    if (settings && briefing === undefined) setBriefing(briefingDue(settings.lastBriefingDate, settings.briefingHour, Date.now()))
  }, [settings, briefing])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [log.length])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    void send(text)
    setText('')
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center px-4 pt-6 md:pt-12">
      <motion.p className="font-hud text-xs tracking-[0.3em] text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        {formatDateRo(now).toUpperCase()}
      </motion.p>
      <motion.h1 className="hud-title glow mt-2 text-center text-xl md:text-2xl" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        {greetingFor(now)}, {settings?.displayName ?? 'Vic'}
      </motion.h1>

      <button className="mt-6 rounded-full" aria-label={canListen ? (listening ? 'Oprește ascultarea' : 'Vorbește cu Jarvis') : 'Reactor'}
        onClick={() => (canListen ? toggleListening() : setReactor(reactor === 'idle' ? 'speaking' : 'idle'))}>
        <Reactor state={reactor} size={log.length ? 170 : 230} />
      </button>
      <p className="mt-3 h-5 font-hud text-xs tracking-widest text-cyan-dim">
        {reactor === 'listening' ? 'ASCULT…' : reactor === 'speaking' ? 'RĂSPUND…' : 'ÎN AȘTEPTARE'}
      </p>

      {resume && log.length === 0 && (
        <Link to={resume.context.path} className="mt-3 rounded-full border border-cyan/40 bg-cyan/5 px-3 py-1.5 text-xs text-cyan">
          ↻ Continuă: {contextPhrase(resume.context)}
          {resume.device.id !== getDeviceId() && <span className="text-muted"> · {resume.device.name} · {ago(resume.device.lastSeenAt, Date.now())}</span>}
        </Link>
      )}

      <AnimatePresence>{briefing && <BriefingCard onClose={() => setBriefing(false)} />}</AnimatePresence>
      {briefing === false && log.length === 0 && (
        <button onClick={() => setBriefing(true)} className="mt-2 text-xs text-cyan-dim underline-offset-4 hover:underline">Arată briefingul zilei</button>
      )}

      <div className="mt-4 w-full space-y-2" aria-live="polite">
        <AnimatePresence initial={false}>
          {log.map((l) => (
            <motion.div key={l.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
              className={l.from === 'vic' ? 'ml-10 flex justify-end' : 'mr-6'}>
              <div className={`rounded-lg px-3 py-2 text-sm ${l.from === 'vic' ? 'bg-cyan/10' : 'hud-panel'}`}>
                {l.ai && <span className="mr-1.5 rounded border border-gold/50 px-1 text-[10px] font-semibold text-gold" title="Răspuns prin modul AI">AI</span>}
                {l.text}
                {l.suggestions && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {l.suggestions.map((s) => (
                      <button key={s} onClick={() => void send(s)} className="rounded-full border border-cyan/40 px-2.5 py-1 text-xs text-cyan">„{s}”</button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {busy && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mr-6 text-sm text-cyan-dim">Mă gândesc…</motion.p>}
        {interim && <p className="ml-10 text-right text-sm italic text-cyan-dim">{interim}…</p>}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="hud-panel mt-4 flex w-full items-center gap-2 p-2 transition-colors focus-within:border-cyan/60">
        <input id="command-input" value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Scrie o comandă… ex: ce am azi?" autoComplete="off" enterKeyHint="send"
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base text-text placeholder:text-muted focus:outline-none focus-visible:outline-none" />
        {canListen && !text && (
          <button type="button" onClick={toggleListening} aria-label={listening ? 'Oprește ascultarea' : 'Dictează'}
            className={`rounded-lg p-2 ${listening ? 'text-alert' : 'text-cyan'} md:inline hidden`}><Icon name="mic" /></button>
        )}
        <button type="submit" disabled={busy} aria-label="Trimite" className="rounded-lg p-2 text-cyan disabled:opacity-40"><Icon name="send" /></button>
      </form>

      {log.length === 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {HINTS.map((h) => (
            <button key={h} onClick={() => void send(h)} className="rounded-full border border-line px-3 py-1 text-xs text-muted">{h}</button>
          ))}
        </div>
      )}
    </section>
  )
}
