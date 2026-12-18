import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useLive, useRepos } from '../../data'
import type { Device, DeviceKind } from '../../data/models'
import { ago, contextPhrase, getDeviceId } from '../../lib/device'
import { modules } from '../registry'
import { Icon } from '../../ui/Icon'
import { inputCls } from '../../ui/Modal'

const KIND_ICON: Record<DeviceKind, string> = { telefon: '📱', pc: '💻', tableta: '📲' }

function DeviceCard({ d, current }: { d: Device; current: boolean }) {
  const { devices } = useRepos()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(d.name)
  const now = Date.now()
  const online = current || now - d.lastSeenAt < 5 * 60000
  const mod = modules.find((m) => m.id === d.lastModule)

  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`hud-panel p-4 ${current ? 'border-cyan/60' : ''}`}>
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden>{KIND_ICON[d.kind]}</span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} aria-label="Nume dispozitiv"
              onBlur={() => { if (name.trim()) void devices.update(d.id, { name: name.trim() }); setEditing(false) }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          ) : (
            <p className="truncate font-hud text-lg font-semibold">{d.name} {current && <span className="ml-1 rounded border border-cyan/50 px-1.5 text-[10px] text-cyan">ACESTA</span>}</p>
          )}
          <p className="text-xs text-muted">
            <span className={`mr-1 inline-block h-2 w-2 rounded-full ${online ? 'bg-cyan shadow-[0_0_6px_var(--color-cyan)]' : 'bg-line'}`} />
            {d.platform} · {current ? 'activ acum' : ago(d.lastSeenAt, now)}
          </p>
        </div>
        {!editing && <button onClick={() => setEditing(true)} aria-label="Redenumește" className="text-muted"><Icon name="edit" className="h-5 w-5" /></button>}
      </div>
      <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
        {mod && <p className="text-muted">Ultimul modul: <span className="text-text">{mod.title}</span></p>}
        {d.lastContext && <p className="text-muted">Ultima dată la: <Link to={d.lastContext.path} className="text-cyan underline-offset-4 hover:underline">{contextPhrase(d.lastContext)}</Link></p>}
      </div>
      <div className="mt-3 flex items-center gap-2">
        {(['telefon', 'tableta', 'pc'] as DeviceKind[]).map((k) => (
          <button key={k} onClick={() => void devices.update(d.id, { kind: k })} aria-pressed={d.kind === k}
            className={`rounded-lg border px-2 py-1 text-xs ${d.kind === k ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>{KIND_ICON[k]} {k === 'tableta' ? 'tabletă' : k === 'pc' ? 'PC' : k}</button>
        ))}
        {!current && <button onClick={() => void devices.remove(d.id)} className="ml-auto text-xs text-alert">Elimină</button>}
      </div>
    </motion.li>
  )
}

export default function DevicesPage() {
  const list = useLive<Device[]>((r) => r.devices) ?? []
  const me = getDeviceId()
  const sorted = [...list].sort((a, b) => Number(b.id === me) - Number(a.id === me) || b.lastSeenAt - a.lastSeenAt)
  return (
    <section className="mx-auto max-w-2xl p-4 md:p-8">
      <h1 className="hud-title glow text-xl">Dispozitive</h1>
      <ul className="mt-4 space-y-3">{sorted.map((d) => <DeviceCard key={d.id} d={d} current={d.id === me} />)}</ul>
      <p className="mt-6 text-center text-xs text-muted">
        Jarvis ține minte unde ați rămas pe fiecare dispozitiv. Spuneți „unde am rămas” ca să reluați.
        Celelalte dispozitive apar aici după sincronizarea din Etapa 6.
      </p>
    </section>
  )
}
