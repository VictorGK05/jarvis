import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLive, useRepos } from '../../data'
import type { Design3D, Settings } from '../../data/models'
import { clampParam } from '../../design/templates'
import { estimate, formatDuration, recommendations, recommendedInfill } from '../../design/estimate'
import { MATERIALS, MATERIAL_IDS, type MaterialId } from '../../design/materials'
import { freeSpec, previousVersion, templateFor, withVersion } from '../../design/designs'
import { SpecError } from '../../design/free'
import { useCsgReady } from './useCsg'
import { Icon } from '../../ui/Icon'
import { inputCls } from '../../ui/Modal'
import { meshOf, renderBuffers, toSTL } from '../../design/geometry'
import { saveFile, slug } from '../../lib/download'

const DesignViewer = lazy(() => import('./DesignViewer'))

function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') ?? c.getContext('webgl')) } catch { return false }
}

const SHAPES = { box: 'cub', cylinder: 'cilindru', cone: 'con', sphere: 'sferă', prism: 'contur' } as const

const bar = (n: number) => '▮'.repeat(n) + '▯'.repeat(5 - n)

export default function DesignDetail() {
  const { id } = useParams()
  const { designs } = useRepos()
  const navigate = useNavigate()
  const all = useLive<Design3D[]>((r) => r.designs)
  const settings = useLive<Settings>((r) => r.settings)
  const d = all?.find((x) => x.id === id)
  // un slider trage multe valori: salvăm versiunea o singură dată pe gest
  const dragging = useRef(false)
  const [name, setName] = useState('')
  useEffect(() => {
    if (!d) return
    setName(d.name)
    // designul deschis devine „curent” pentru comenzile vocale („mai înalt cu 2 cm”)
    void designs.update(d.id, { openedAt: Date.now() })
  }, [d?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const webgl = useMemo(hasWebGL, [])
  // modelele libere au nevoie de motorul CSG (încărcat leneș)
  const spec = freeSpec(d)
  const free = !!spec
  const csgOk = useCsgReady(free)
  const specKey = spec ? JSON.stringify(spec) : ''
  const tmpl = useMemo(() => (d && (!free || csgOk === true) ? templateFor(d) : undefined),
    [d?.templateId, specKey, d?.name, d?.material, csgOk]) // eslint-disable-line react-hooks/exhaustive-deps
  // parametrii afișați: locali (răspuns instant la slider), sincronizați din baza de date
  const [params, setParams] = useState<Record<string, number>>()
  const savedKey = d ? JSON.stringify(d.params) : ''
  useEffect(() => { if (d) setParams(d.params) }, [savedKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const [warn, setWarn] = useState('')
  const buffers = useMemo(() => {
    if (!tmpl || !params) return undefined
    try { return renderBuffers(meshOf(tmpl.build(params))) } catch (e) { console.warn(e); return undefined }
  }, [params, tmpl])

  if (!all) return null
  if (!d) return <p className="p-6 text-muted">Designul nu există, domnule.</p>
  if (free && csgOk === 'error') return <p className="p-6 text-alert">Motorul 3D nu s-a putut încărca (fără internet la prima deschidere?).</p>
  if (free && !tmpl) return <p className="p-6 text-muted">Se pregătește modelul 3D…</p>
  const t = tmpl
  if (!t) return <p className="p-6 text-muted">Șablon necunoscut: {d.templateId}</p>
  const mat = d.material as MaterialId
  const P = params ?? d.params
  const setParam = (key: string, v: number, version: boolean) => {
    const next = { ...P, [key]: v }
    if (free) {
      // o combinație care nu se poate construi (ex. gaura mai mare decât piesa) nu se aplică
      try { t.build(next); setWarn('') } catch (e) { if (e instanceof SpecError) { setWarn(e.message); return } throw e }
    }
    setParams(next)
    void change({ params: next }, version)
  }
  const e = estimate(t, P, mat, d.infill, settings?.filamentPrices?.[mat])
  const m = MATERIALS[mat]

  const change = (patch: Partial<Pick<Design3D, 'params' | 'material' | 'infill'>>, version = true) =>
    designs.update(d.id, version ? withVersion(d, patch, Date.now()) : patch)

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <div className="flex items-center gap-2">
        <button onClick={() => navigate('/design3d')} aria-label="Înapoi" className="text-muted"><Icon name="back" /></button>
        <input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => name.trim() && name !== d.name && designs.update(d.id, { name: name.trim() })}
          className="min-w-0 flex-1 bg-transparent font-hud text-xl font-semibold text-cyan focus:outline-none" aria-label="Nume design" />
        <button disabled={!d.versions.length} onClick={() => { const p = previousVersion(d); if (p) void designs.update(d.id, p) }}
          className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted disabled:opacity-40">Anulează</button>
      </div>
      <p className="mt-1 text-xs text-muted">{free ? <><span className="mr-1 rounded border border-gold/50 px-1 text-[10px] text-gold">MODEL LIBER</span>{t.description}</> : `${t.name} · ${t.description}`}</p>

      <div className="hud-panel mt-4 h-72 overflow-hidden md:h-96">
        {webgl && buffers ? (
          <Suspense fallback={<p className="flex h-full items-center justify-center text-sm text-muted">Se încarcă vizualizarea 3D…</p>}>
            <DesignViewer positions={buffers.positions} size={buffers.size} color={m.color} />
          </Suspense>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-hud text-3xl font-semibold text-cyan glow">{e.size.map((x) => Math.round(x)).join(' × ')}<span className="text-base"> mm</span></p>
            <p className="mt-1 text-xs text-muted">Browserul nu are WebGL — vizualizarea 3D nu e disponibilă.</p>
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center md:grid-cols-4">
        {[[`${Math.round(e.grams)} g`, 'masă'], [`${e.meters} m`, 'filament'], [`${e.cost.toFixed(2)} lei`, 'cost'], [formatDuration(e.minutes), 'print ~']].map(([v, l]) => (
          <div key={l} className="hud-panel p-2"><p className="font-hud text-lg font-semibold">{v}</p><p className="text-[11px] text-muted">{l}</p></div>
        ))}
      </div>

      <div className="hud-panel mt-3 space-y-3 p-4">
        <h2 className="hud-title text-sm">Parametri</h2>
        {warn && <p role="alert" className="text-xs text-alert">Nu se poate: {warn}</p>}
        {!t.params.length && <p className="text-sm text-muted">Modelul nu are parametri ajustabili.</p>}
        {t.params.map((p) => (
          <label key={p.key} className="block">
            <div className="flex justify-between text-sm"><span>{p.label}</span>
              <span className="text-cyan">{p.unit === 'da/nu' ? (P[p.key] ? 'da' : 'nu') : `${P[p.key]} ${p.unit}`}</span></div>
            {p.unit === 'da/nu' ? (
              <input type="checkbox" checked={!!P[p.key]} onChange={(ev) => setParam(p.key, ev.target.checked ? 1 : 0, true)} className="mt-1 h-5 w-5 accent-cyan" />
            ) : (
              <input type="range" min={p.min} max={p.max} step={p.step} value={P[p.key]} className="w-full accent-cyan"
                onPointerDown={() => { dragging.current = false }}
                onChange={(ev) => {
                  setParam(p.key, clampParam(p, Number(ev.target.value)), !dragging.current)
                  dragging.current = true
                }}
                onPointerUp={() => { dragging.current = false }} />
            )}
          </label>
        ))}
      </div>

      <div className="hud-panel mt-3 space-y-3 p-4">
        <h2 className="hud-title text-sm">Material</h2>
        <div className="grid grid-cols-5 gap-1">
          {MATERIAL_IDS.map((id) => (
            <button key={id} onClick={() => void change({ material: id })} aria-pressed={mat === id}
              className={`rounded-lg border py-2 text-xs ${mat === id ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>{id}</button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div><p className="text-muted">Rezistență</p><p className="text-cyan">{bar(m.strength)}</p></div>
          <div><p className="text-muted">Flexibilitate</p><p className="text-cyan">{bar(m.flexibility)}</p></div>
          <div><p className="text-muted">Căldură</p><p className="text-cyan">{bar(m.heat)}</p></div>
        </div>
        <p className="text-sm"><b className="text-cyan">Bun pentru:</b> {m.goodFor}</p>
        <p className="text-sm"><b className="text-alert">De evitat:</b> {m.avoid}</p>
        <label className="block text-sm">
          <div className="flex justify-between"><span>Umplutură</span><span className="text-cyan">{d.infill}% {d.infill === recommendedInfill(t) && <span className="text-muted">(rec.)</span>}</span></div>
          <input type="range" min={0} max={100} step={5} value={d.infill} className="w-full accent-cyan" onChange={(ev) => void change({ infill: Number(ev.target.value) }, false)} />
        </label>
      </div>

      {spec && (
        <div className="hud-panel mt-3 p-4">
          <h2 className="hud-title text-sm">Piese</h2>
          <ul className="mt-2 grid gap-1 text-sm md:grid-cols-2">
            {spec.parts.map((p, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs ${p.op === 'sub' ? 'border-alert/60 text-alert' : 'border-cyan/60 text-cyan'}`}>{p.op === 'sub' ? '−' : '+'}</span>
                <span className="truncate">{p.label || SHAPES[p.shape]}</span>
                <span className="ml-auto text-xs text-muted">{SHAPES[p.shape]}{p.count && p.count !== '1' ? ` ×${p.count}` : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="hud-panel mt-3 p-4">
        <h2 className="hud-title text-sm">Recomandări</h2>
        <ul className="mt-2 space-y-1 text-sm">{[...recommendations(t, P, mat, d.infill), ...(spec?.notes ?? [])].map((r) => <li key={r} className="text-gold">› {r}</li>)}</ul>
      </div>

      <button onClick={() => saveFile(toSTL(meshOf(t.build(P)), d.name), `${slug(d.name)}.stl`, 'model/stl')}
        className="mt-4 w-full rounded-lg border border-gold/60 bg-gold/10 py-3 font-hud text-base font-semibold text-gold">
        Exportă STL
      </button>
      <p className="mt-3 text-center text-xs text-muted">Comenzi: „mai înalt cu 2 cm”, „lățimea 80 mm”, „fă-l din PETG”, „cât cântărește”, „exportă STL”.</p>

      <div className="mt-4 flex gap-2">
        <input readOnly value={`${e.triangles} triunghiuri · volum ${e.volumeCm3} cm³`} className={`${inputCls} flex-1 text-xs text-muted`} aria-label="Detalii plasă" />
        <button onClick={async () => { await designs.remove(d.id); navigate('/design3d') }} className="rounded-lg border border-alert/50 px-3 text-sm text-alert">Șterge</button>
      </div>
    </section>
  )
}
