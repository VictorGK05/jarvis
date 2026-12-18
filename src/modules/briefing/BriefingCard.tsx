import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useRepos } from '../../data'
import { dateKey } from '../../data/logic/habits'
import { buildBriefing, type Briefing } from '../../brain/briefing'
import { getForecast } from '../../services/weather'
import { hasSynthesis, speak, stopSpeaking } from '../../voice/synthesis'
import { useJarvis } from '../../app/jarvisState'
import { btnCls, btnGhostCls } from '../../ui/Modal'

/** Briefingul zilei pe pagina Acasă: rezumat + „Citește-mi”. */
export function BriefingCard({ onClose }: { onClose: () => void }) {
  const repos = useRepos()
  const { setReactor } = useJarvis()
  const [b, setB] = useState<Briefing>()
  const [reading, setReading] = useState(false)

  useEffect(() => {
    let alive = true
    const now = Date.now()
    void (async () => {
      // întâi fără vreme (instant), apoi cu vreme când sosește
      const first = await buildBriefing(repos, now)
      if (alive) setB(first)
      const f = await getForecast().catch(() => undefined)
      if (f && alive) setB(await buildBriefing(repos, now, f))
    })()
    return () => { alive = false }
  }, [repos])

  useEffect(() => () => stopSpeaking(), [])

  const read = async () => {
    if (!b) return
    if (reading) { stopSpeaking(); return }
    const s = await repos.settings.get()
    setReading(true); setReactor('speaking')
    await speak(b.speech, { rate: s.voiceRate })
    setReading(false); setReactor('idle')
  }

  const close = async () => {
    stopSpeaking()
    await repos.settings.update({ lastBriefingDate: dateKey(Date.now()) })
    onClose()
  }

  if (!b) return null
  return (
    <motion.div className="hud-panel mt-5 w-full p-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
      role="region" aria-label="Briefingul zilei">
      <p className="hud-title text-xs">Briefingul zilei</p>
      <ul className="mt-3 space-y-2">
        {b.lines.map((l) => (
          <li key={l.title}>
            <Link to={l.link ?? '/'} className="flex gap-3 rounded-lg p-1 text-sm active:bg-cyan/10">
              <span className="text-lg leading-5" aria-hidden>{l.icon}</span>
              <span><b className="font-hud text-cyan">{l.title}</b> <span className="text-text/90">{l.text}</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2">
        {hasSynthesis() && <button onClick={() => void read()} className={`${btnCls} flex-1`}>{reading ? 'Oprește' : 'Citește-mi'}</button>}
        <button onClick={() => void close()} className={`${btnGhostCls} flex-1`}>Am înțeles</button>
      </div>
    </motion.div>
  )
}
