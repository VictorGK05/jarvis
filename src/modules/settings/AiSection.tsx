import { useEffect, useState } from 'react'
import { askerFor, loadAiConfig, PROVIDERS, saveAiConfig, type AiConfig, type AiProviderId } from '../../ai'
import { inputCls, btnGhostCls } from '../../ui/Modal'

/** Mod AI (opțional): furnizor, cheie (doar pe acest dispozitiv), test. */
export function AiSection({ addressAs }: { addressAs: string }) {
  const [c, setC] = useState<AiConfig>(loadAiConfig)
  const [show, setShow] = useState(false)
  const [test, setTest] = useState<{ ok: boolean; text: string } | 'busy'>()
  useEffect(() => { const f = () => setC(loadAiConfig()); window.addEventListener('jarvis-ai', f); return () => window.removeEventListener('jarvis-ai', f) }, [])
  const set = (p: Partial<AiConfig>) => { setC(saveAiConfig(p)); setTest(undefined) }
  const meta = PROVIDERS[c.provider]
  const key = c[meta.key]

  const runTest = async () => {
    const ask = askerFor({ ...c, on: true })?.ask
    if (!ask) return setTest({ ok: false, text: 'Introduceți întâi cheia.' })
    setTest('busy')
    try {
      const r = await ask('Salut! Prezintă-te într-o propoziție.', { now: Date.now(), projects: [], addressAs })
      setTest({ ok: true, text: r.kind === 'answer' ? r.answer : 'Conexiune reușită.' })
    } catch (e) { setTest({ ok: false, text: (e as Error).message }) }
  }

  return (
    <div className="hud-panel mt-3 space-y-4 p-4">
      <h2 className="hud-title text-sm">Mod AI (opțional)</h2>
      <button type="button" role="switch" aria-checked={c.on} onClick={() => set({ on: !c.on })} className="flex w-full items-center justify-between gap-3 text-left">
        <span>
          <span className="block text-sm">Mod AI</span>
          <span className="block text-xs text-muted">Fără internet, Jarvis folosește parserul local, ca până acum.</span>
        </span>
        <span className={`relative h-6 w-11 shrink-0 rounded-full border transition ${c.on ? 'border-cyan bg-cyan/30' : 'border-line bg-bg'}`}>
          <span className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${c.on ? 'left-5.5 bg-cyan shadow-[0_0_8px_var(--color-cyan)]' : 'left-0.5 bg-muted'}`} />
        </span>
      </button>

      <div>
        <p className="mb-1 text-xs text-muted">Ce trece prin AI</p>
        <div className="grid grid-cols-2 gap-2">
          {([['all', 'Tot'], ['fallback', 'Doar ce nu înțeleg']] as const).map(([m, label]) => (
            <button key={m} onClick={() => set({ mode: m })} aria-pressed={c.mode === m}
              className={`rounded-lg border py-2 text-sm ${c.mode === m ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>{label}</button>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">
          {c.mode === 'all'
            ? 'Fiecare mesaj e trimis furnizorului AI (înțelege orice formulare; ~1–2 s în plus). Acțiunile rămân locale: AI-ul alege doar ce să facă.'
            : 'Comenzile cunoscute merg instant, local; doar ce nu înțelege parserul ajunge la AI.'}
        </p>
      </div>

      <div>
        <p className="mb-1 text-xs text-muted">Furnizor</p>
        <div className="grid gap-2">
          {(Object.keys(PROVIDERS) as AiProviderId[]).map((id) => (
            <button key={id} onClick={() => set({ provider: id })} aria-pressed={c.provider === id}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${c.provider === id ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>
              {PROVIDERS[id].label}
            </button>
          ))}
        </div>
      </div>

      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted">Cheie API {c.provider === 'gemini' ? 'Gemini' : 'Anthropic'}</span>
        <span className="flex gap-2">
          <input type={show ? 'text' : 'password'} value={key} onChange={(e) => set({ [meta.key]: e.target.value } as Partial<AiConfig>)}
            autoComplete="off" spellCheck={false} placeholder="lipiți cheia aici" className={`${inputCls} min-w-0 flex-1 font-mono`} />
          <button type="button" onClick={() => setShow(!show)} className={btnGhostCls} aria-label={show ? 'Ascunde cheia' : 'Arată cheia'}>{show ? 'Ascunde' : 'Arată'}</button>
        </span>
        <span className="mt-1 block text-xs text-muted">{meta.hint} Cheia rămâne doar pe acest dispozitiv — nu se sincronizează și nu ajunge în cod.</span>
      </label>

      {c.provider === 'gemini' && (
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Model Gemini</span>
          <input value={c.geminiModel} onChange={(e) => set({ geminiModel: e.target.value })} spellCheck={false} className={`${inputCls} font-mono`} />
          <span className="mt-1 block text-xs text-muted">„gemini-flash-latest” = cel mai nou model Flash gratuit.</span>
        </label>
      )}

      <button onClick={() => void runTest()} disabled={test === 'busy' || !key.trim()} className={`${btnGhostCls} w-full disabled:opacity-50`}>
        {test === 'busy' ? 'Se testează…' : 'Testează conexiunea'}
      </button>
      {test && test !== 'busy' && <p role="status" className={`text-sm ${test.ok ? 'text-cyan' : 'text-alert'}`}>{test.text}</p>}
    </div>
  )
}
