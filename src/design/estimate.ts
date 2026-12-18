import { bounds, meshOf, surfaceArea, volume, type Vec3 } from './geometry'
import { MATERIALS, type MaterialId } from './materials'
import type { Params, Template } from './templates'

export interface Estimate {
  /** L × l × h (mm) */
  size: Vec3
  /** volumul piesei pline (cm³) */
  volumeCm3: number
  /** grame de filament */
  grams: number
  /** metri de filament 1,75 mm */
  meters: number
  /** lei */
  cost: number
  /** minute, aproximativ */
  minutes: number
  triangles: number
}

const FILAMENT_AREA = Math.PI * 0.875 * 0.875 // mm² (1,75 mm)
const SHELL = 0.85 // mm: pereți (2 × 0,45) + straturi sus/jos, în medie
const FLOW = 7 // mm³/s — viteză medie realistă cu duză 0,4

/** Umplutura recomandată (%) pentru șablon. */
export const recommendedInfill = (t: Template) => (t.functional ? (t.id === 'carlig' || t.id === 'coltar' ? 40 : 25) : 15)

/** Estimări pentru printare: masă, filament, cost, timp. */
export function estimate(t: Template, p: Params, material: MaterialId, infillPct: number, pricePerKg?: number): Estimate {
  const tris = meshOf(t.build(p))
  const v = volume(tris)
  const shell = Math.min(v, surfaceArea(tris) * SHELL)
  const printed = shell + (v - shell) * (infillPct / 100)
  const m = MATERIALS[material]
  const grams = (printed / 1000) * m.density
  return {
    size: bounds(tris).size.map((x) => Math.round(x * 10) / 10) as Vec3,
    volumeCm3: Math.round(v / 100) / 10,
    grams: Math.round(grams * 10) / 10,
    meters: Math.round((printed / FILAMENT_AREA / 1000) * 100) / 100,
    cost: Math.round((grams / 1000) * (pricePerKg ?? m.pricePerKg) * 100) / 100,
    minutes: Math.round((printed / FLOW) * 1.35 / 60 + 4),
    triangles: tris.length,
  }
}

/** Recomandări de printare (text). */
export function recommendations(t: Template, p: Params, material: MaterialId, infillPct: number): string[] {
  const m = MATERIALS[material]
  const out = [
    `Umplutură ${infillPct}%${infillPct === recommendedInfill(t) ? ' (recomandat)' : ` (recomandat ${recommendedInfill(t)}%)`}.`,
    t.supports(p) ? 'Are nevoie de suporturi.' : 'Fără suporturi.',
    t.orientation,
    `${m.id}: duză ${m.nozzle[0]}–${m.nozzle[1]} °C, pat ${m.bed[0]}–${m.bed[1]} °C.`,
  ]
  const thin = t.params.find((d) => (d.key === 't') && p.t! < 1.2)
  if (thin) out.push('Pereții sub 1,2 mm sunt fragili — cel puțin 3 linii de 0,4 mm.')
  if (material === 'PLA' && t.functional) out.push('Pentru piese care stau la soare sau în mașină, alegeți PETG/ASA.')
  return out
}

/** „1 h 25 min” */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`
}
