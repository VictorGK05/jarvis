import { useEffect, useState, type ReactNode } from 'react'
import { useLive, useRepos } from '../../data'
import type { Settings } from '../../data/models'
import { MATERIALS, MATERIAL_IDS } from '../../design/materials'
import { hasSynthesis, speak } from '../../voice/synthesis'
import { hasRecognition } from '../../voice/recognition'
import { chime } from '../../lib/beep'
import { inputCls } from '../../ui/Modal'
import { BackupSection } from './BackupSection'
import { CloudSection } from './CloudSection'
import { AiSection } from './AiSection'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="hud-panel mt-3 space-y-4 p-4">
      <h2 className="hud-title text-sm">{title}</h2>
      {children}
    </div>
  )
}

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 text-left">
      <span><span className="block text-sm">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full border transition ${on ? 'border-cyan bg-cyan/30' : 'border-line bg-bg'}`}>
        <span className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${on ? 'left-5.5 bg-cyan shadow-[0_0_8px_var(--color-cyan)]' : 'left-0.5 bg-muted'}`} />
      </span>
    </button>
  )
}

export default function SettingsPage() {
  const { settings: repo } = useRepos()
  const s = useLive<Settings>((r) => r.settings)
  const [name, setName] = useState('')
  useEffect(() => { if (s) setName(s.displayName) }, [s?.displayName]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null

  const set = (patch: Partial<Omit<Settings, 'updatedAt'>>) => void repo.update(patch)
  const a = s.addressAs === 'Vic' ? s.displayName : 'domnule'

  return (
    <section className="mx-auto max-w-2xl p-4 md:p-8">
      <h1 className="hud-title glow text-xl">Setări</h1>

      <CloudSection />

      <Section title="Profil">
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Numele dumneavoastră</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== s.displayName && set({ displayName: name.trim() })}
            className={inputCls} maxLength={30} />
        </label>
        <div>
          <p className="mb-1 text-xs text-muted">Jarvis vă spune</p>
          <div className="grid grid-cols-2 gap-2">
            {(['domnule', 'Vic'] as const).map((v) => (
              <button key={v} onClick={() => set({ addressAs: v })} aria-pressed={s.addressAs === v}
                className={`rounded-lg border py-2 text-sm ${s.addressAs === v ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>
                „{v === 'Vic' ? s.displayName : 'domnule'}”
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Voce și sunete">
        <Toggle label="Răspunsuri cu voce" hint={hasSynthesis() ? 'Jarvis citește răspunsurile la comenzile vorbite.' : 'Browserul nu are sinteză vocală.'}
          on={s.voiceOn} onChange={(v) => set({ voiceOn: v })} />
        <label className="block text-sm">
          <div className="flex justify-between"><span>Viteza vocii</span><span className="text-cyan">{s.voiceRate.toFixed(1)}×</span></div>
          <input type="range" min={0.6} max={1.6} step={0.1} value={s.voiceRate} onChange={(e) => set({ voiceRate: Number(e.target.value) })} className="w-full accent-cyan" />
        </label>
        {hasSynthesis() && (
          <button onClick={() => void speak(`Sistemele sunt online, ${a}. Așa sună vocea mea.`, { rate: s.voiceRate })}
            className="rounded-lg border border-cyan/50 bg-cyan/10 px-3 py-2 text-sm text-cyan">Testează vocea</button>
        )}
        <Toggle label="Sunete" hint="Semnal la finalul sesiunii de focus." on={s.soundsOn} onChange={(v) => { set({ soundsOn: v }); if (v) chime() }} />
        <p className="text-xs text-muted">Microfon: {hasRecognition() ? 'disponibil (română).' : 'indisponibil în acest browser — folosiți tastatura.'}</p>
      </Section>

      <Section title="Briefing">
        <label className="block text-sm">
          <div className="flex justify-between"><span>Apare după ora</span><span className="text-cyan">{String(s.briefingHour).padStart(2, '0')}:00</span></div>
          <input type="range" min={0} max={14} step={1} value={s.briefingHour} onChange={(e) => set({ briefingHour: Number(e.target.value) })} className="w-full accent-cyan" />
        </label>
        <button onClick={() => set({ lastBriefingDate: undefined })} className="rounded-lg border border-line px-3 py-2 text-xs text-muted">Arată din nou briefingul de azi</button>
      </Section>

      <Section title="Prețul filamentului (lei/kg)">
        <div className="grid grid-cols-5 gap-2">
          {MATERIAL_IDS.map((m) => (
            <label key={m} className="text-center text-xs">
              <span className="mb-1 block text-muted">{m}</span>
              <input type="number" min={10} max={1000} inputMode="numeric" aria-label={`Preț ${m}`}
                value={s.filamentPrices?.[m] ?? MATERIALS[m].pricePerKg}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (v > 0) set({ filamentPrices: { ...s.filamentPrices, [m]: v } })
                }}
                className={`${inputCls} px-1 text-center text-sm`} />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Folosit la estimările de cost din Design 3D.</p>
      </Section>

      <AiSection addressAs={a} />

      <BackupSection s={s} />

      <p className="mt-6 text-center text-xs text-muted">J.A.R.V.I.S.</p>
    </section>
  )
}
