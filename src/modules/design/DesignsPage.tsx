import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useLive, useRepos } from '../../data'
import type { Design3D, Settings } from '../../data/models'
import { TEMPLATES, templateById } from '../../design/templates'
import { freeSpec, newDesign, newFreeDesign, templateFor } from '../../design/designs'
import { FREE_EXAMPLES } from '../../design/freeExamples'
import { validateSpec } from '../../design/free'
import { loadCsg } from '../../design/csg'
import { useCsgReady } from './useCsg'
import { estimate } from '../../design/estimate'
import type { MaterialId } from '../../design/materials'

export default function DesignsPage() {
  const { designs } = useRepos()
  const list = useLive<Design3D[]>((r) => r.designs)
  const settings = useLive<Settings>((r) => r.settings)
  const navigate = useNavigate()
  const sorted = [...(list ?? [])].sort((a, b) => b.updatedAt - a.updatedAt)

  const anyFree = !!list?.some((d) => freeSpec(d))
  const csgOk = useCsgReady(anyFree)
  const createFree = async (i: number) => {
    const ex = FREE_EXAMPLES[i]!
    await loadCsg()
    const d = await designs.create(newFreeDesign(validateSpec(ex.spec), ex.name, ex.material))
    navigate(`/design3d/${d.id}`)
  }

  const create = async (id: string) => {
    const d = await designs.create(newDesign(templateById(id)!))
    navigate(`/design3d/${d.id}`)
  }

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <h1 className="hud-title glow text-xl">Design 3D</h1>

      {sorted.length > 0 && (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {sorted.map((d) => {
            const t = !freeSpec(d) || csgOk === true ? templateFor(d) : undefined
            if (!t && !freeSpec(d)) return null
            let e: ReturnType<typeof estimate> | undefined
            try { e = t && estimate(t, d.params, d.material as MaterialId, d.infill, settings?.filamentPrices?.[d.material]) } catch { e = undefined }
            return (
              <motion.li key={d.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <Link to={`/design3d/${d.id}`} className="hud-panel block p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-hud text-lg font-semibold leading-tight">{d.name}</h2>
                    <span className="rounded border border-line px-2 py-0.5 text-[11px] text-muted">{d.material}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {freeSpec(d) && <span className="mr-1 rounded border border-gold/50 px-1 text-[10px] text-gold">LIBER</span>}
                    {e ? `${e.size.map(Math.round).join(' × ')} mm · ~${Math.round(e.grams)} g · ${e.cost.toFixed(2)} lei` : '…'}
                  </p>
                </Link>
              </motion.li>
            )
          })}
        </ul>
      )}

      <h2 className="hud-title mt-6 text-sm">Design nou din șablon</h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <button onClick={() => void create(t.id)} className="hud-panel h-full w-full p-3 text-left active:bg-cyan/10">
              <p className="font-hud font-semibold text-cyan">{t.name}</p>
              <p className="mt-1 text-xs text-muted">{t.description}</p>
            </button>
          </li>
        ))}
      </ul>
      <h2 className="hud-title mt-6 text-sm">Model liber</h2>
      <p className="mt-1 text-xs text-muted">Orice obiect: forme adunate și scăzute (găuri, cavități, matrițe), cu dimensiuni ajustabile.
        Cu Modul AI pornit, spuneți-i lui Jarvis ce vreți: „fă-mi o matriță pentru o bilă de 3 cm”.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        {FREE_EXAMPLES.map((ex, i) => (
          <li key={ex.name}>
            <button onClick={() => void createFree(i)} className="hud-panel h-full w-full p-3 text-left active:bg-cyan/10">
              <p className="font-hud font-semibold text-gold">{ex.name}</p>
              <p className="mt-1 text-xs text-muted">{ex.spec.description}</p>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-xs text-muted">Sau spuneți: „vreau un design 3D pentru un suport de telefon”.</p>
    </section>
  )
}
