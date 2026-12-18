/**
 * MODELE LIBERE: orice obiect descris ca parametri + piese (cub, cilindru, con, sferă, prismă din contur),
 * adunate sau scăzute (găuri, cavități, matrițe). Dimensiunile sunt expresii peste parametri („L - 2*t”),
 * deci modelul rămâne ajustabil din slidere și din comenzi, ca un șablon.
 * Specificația o generează AI-ul; aici e validată strict și construită cu CSG.
 */
import { normalize } from '../lib/text'
import { MATERIAL_IDS, type MaterialId } from './materials'
import { evalExpr, ExprError } from './expr'
import { csg, solidTriangles, type Solid } from './csg'
import type { Vec3 } from './geometry'
import type { ParamDef, Params, Template } from './templates'

export const FREE_TEMPLATE_ID = 'liber'

export interface FreeParam { key: string; label: string; unit: 'mm' | '°' | 'buc'; min: number; max: number; value: number }

export type FreeShape = 'box' | 'cylinder' | 'cone' | 'sphere' | 'prism'

/** O piesă. Câmpurile numerice sunt expresii (text); „” = valoarea implicită. */
export interface FreePart {
  label: string
  op: 'add' | 'sub'
  shape: FreeShape
  /** poziția: box = colțul minim; cylinder/cone/prism = centrul / originea bazei; sphere = centrul */
  x: string; y: string; z: string
  /** box: lățime (X), adâncime (Y), înălțime (Z); cylinder/cone/prism: h = înălțimea (pe Z) */
  w: string; d: string; h: string
  /** rază (cylinder/sphere/cone jos); r2 = raza de sus a conului */
  r: string; r2: string
  /** prism: contur în planul XY, „x1,y1; x2,y2; …” (numere sau expresii), extrudat pe Z cu h */
  points: string
  /** rotație în grade (în jurul poziției piesei) */
  rx: string; ry: string; rz: string
  /** repetare: count copii, decalate cu dx/dy/dz */
  count: string; dx: string; dy: string; dz: string
}

export interface FreeSpec {
  description: string
  params: FreeParam[]
  parts: FreePart[]
  functional: boolean
  supports: boolean
  orientation: string
  notes: string[]
  /** reguli: expresia trebuie să dea ≥ 0, altfel modelul e refuzat cu mesajul dat */
  limits?: { expr: string; msg: string }[]
}

export class SpecError extends Error {}

const MAX_PARTS = 60
const MAX_INSTANCES = 300
const MAX_DIM = 600
const SEG = 48
const KEY = /^[a-zA-Z_][a-zA-Z0-9_]{0,15}$/
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '')

/** Curăță specificația venită de la AI; aruncă SpecError dacă e inutilizabilă. */
export function validateSpec(raw: unknown): FreeSpec {
  if (!raw || typeof raw !== 'object') throw new SpecError('Model gol.')
  const r = raw as Record<string, unknown>
  const params: FreeParam[] = []
  for (const p of Array.isArray(r.params) ? r.params.slice(0, 20) : []) {
    const q = (p ?? {}) as Record<string, unknown>
    const key = str(q.key, 16)
    if (!KEY.test(key) || params.some((x) => x.key === key) || key in { pi: 1, PI: 1 }) continue
    const unit = q.unit === '°' || q.unit === 'buc' ? q.unit : 'mm'
    let min = Number(q.min), max = Number(q.max), value = Number(q.value)
    if (!Number.isFinite(value)) continue
    if (!Number.isFinite(min)) min = unit === 'buc' ? 1 : Math.max(0.4, value / 4)
    if (!Number.isFinite(max)) max = Math.max(value * 3, min + 1)
    if (min > max) [min, max] = [max, min]
    min = Math.max(unit === 'mm' ? 0.2 : unit === 'buc' ? 0 : -360, min)
    max = Math.min(unit === 'mm' ? MAX_DIM : unit === 'buc' ? 50 : 360, max)
    value = Math.min(max, Math.max(min, unit === 'buc' ? Math.round(value) : value))
    params.push({ key, label: str(q.label, 40) || key, unit, min, max, value })
  }
  const parts: FreePart[] = []
  const F = ['x', 'y', 'z', 'w', 'd', 'h', 'r', 'r2', 'points', 'rx', 'ry', 'rz', 'count', 'dx', 'dy', 'dz'] as const
  for (const p of Array.isArray(r.parts) ? r.parts.slice(0, MAX_PARTS) : []) {
    const q = (p ?? {}) as Record<string, unknown>
    const shape = (['box', 'cylinder', 'cone', 'sphere', 'prism'] as const).find((s) => s === q.shape)
    if (!shape) continue
    const part = { label: str(q.label, 60), op: q.op === 'sub' ? 'sub' : 'add', shape } as FreePart
    for (const f of F) part[f] = str(q[f], f === 'points' ? 600 : 200)
    parts.push(part)
  }
  if (!parts.some((p) => p.op === 'add')) throw new SpecError('Modelul nu are nicio piesă.')
  const spec: FreeSpec = {
    description: str(r.description, 300),
    params, parts,
    functional: r.functional !== false,
    supports: r.supports === true,
    orientation: str(r.orientation, 200) || 'Cu fața cea mai mare și plată pe platou.',
    notes: (Array.isArray(r.notes) ? r.notes : []).map((n) => str(n, 200)).filter(Boolean).slice(0, 6),
    limits: (Array.isArray(r.limits) ? r.limits : []).slice(0, 10).map((l) => {
      const q = (l ?? {}) as Record<string, unknown>
      return { expr: str(q.expr, 200), msg: str(q.msg, 120) || 'Combinație imposibilă.' }
    }).filter((l) => l.expr),
  }
  // o regulă încălcată chiar de valorile inițiale e greșită (generată de AI) → ignorată, nu blochează modelul
  spec.limits = spec.limits!.filter((l) => limitOk(l.expr, specDefaults(spec)))
  // trebuie să se poată construi cu valorile implicite
  buildFreeSolidCheck(spec)
  return spec
}

function limitOk(expr: string, v: Params): boolean {
  try { return evalExpr(expr, v) >= 0 } catch { return true } // o regulă ilizibilă nu blochează modelul
}

export const specDefaults = (s: FreeSpec): Params => Object.fromEntries(s.params.map((p) => [p.key, p.value]))

function points(src: string, vars: Params): [number, number][] {
  const pts = src.split(';').map((pair) => pair.split(/,(?![^(]*\))/)).filter((xy) => xy.length === 2)
    .map(([a, b]) => [evalExpr(a!, vars), evalExpr(b!, vars)] as [number, number])
  if (pts.length < 3) throw new SpecError('Conturul are nevoie de cel puțin 3 puncte.')
  return pts.slice(0, 200)
}

const dim = (v: number, what: string) => {
  if (!(v > 0)) throw new SpecError(`${what} trebuie să fie pozitiv(ă).`)
  return Math.min(v, MAX_DIM * 2)
}

/** Solidul unei piese (o instanță), înainte de poziționare. */
function shapeOf(p: FreePart, v: Params, T: <S extends { delete(): void }>(s: S) => S): Solid {
  const { Manifold, CrossSection } = csg()
  const E = (s: string, fb = 0) => evalExpr(s, v, fb)
  switch (p.shape) {
    case 'box': return T(Manifold.cube([dim(E(p.w), 'Lățimea'), dim(E(p.d), 'Adâncimea'), dim(E(p.h), 'Înălțimea')]))
    case 'cylinder': return T(Manifold.cylinder(dim(E(p.h), 'Înălțimea'), dim(E(p.r), 'Raza'), undefined, SEG))
    case 'cone': {
      const r1 = E(p.r), r2 = Math.max(0, E(p.r2))
      return T(Manifold.cylinder(dim(E(p.h), 'Înălțimea'), dim(r1, 'Raza'), r2, SEG))
    }
    case 'sphere': return T(Manifold.sphere(dim(E(p.r), 'Raza'), SEG))
    case 'prism': {
      let pts = points(p.points, v)
      // orientare anti-orar (aria pozitivă)
      const area = pts.reduce((s, [x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]!; return s + x1 * y2 - x2 * y1 }, 0)
      if (area < 0) pts = [...pts].reverse()
      return T(Manifold.extrude(T(new CrossSection([pts])), dim(E(p.h), 'Înălțimea')))
    }
  }
}

/** Construiește solidul întreg (adunări, apoi scăderi). */
/** `T` ține evidența obiectelor WASM create, ca să fie eliberate după calcul. */
function buildSolid(spec: FreeSpec, params: Params, T: <S extends { delete(): void }>(s: S) => S): Solid {
  const { Manifold } = csg()
  const v: Params = { ...specDefaults(spec), ...params }
  for (const l of spec.limits ?? []) if (!limitOk(l.expr, v)) throw new SpecError(l.msg)
  const adds: Solid[] = [], subs: Solid[] = []
  let instances = 0
  for (const p of spec.parts) {
    try {
      const count = Math.max(0, Math.min(100, Math.round(evalExpr(p.count, v, 1))))
      const base = shapeOf(p, v, T)
      const rot: Vec3 = [evalExpr(p.rx, v), evalExpr(p.ry, v), evalExpr(p.rz, v)]
      const rotated = rot.some((x) => x) ? T(base.rotate(rot)) : base
      const at: Vec3 = [evalExpr(p.x, v), evalExpr(p.y, v), evalExpr(p.z, v)]
      const step: Vec3 = [evalExpr(p.dx, v), evalExpr(p.dy, v), evalExpr(p.dz, v)]
      for (let i = 0; i < count; i++) {
        if (++instances > MAX_INSTANCES) throw new SpecError('Prea multe piese (max. 300).')
        const m = T(rotated.translate([at[0] + step[0] * i, at[1] + step[1] * i, at[2] + step[2] * i]))
        ;(p.op === 'sub' ? subs : adds).push(m)
      }
    } catch (e) {
      if (e instanceof ExprError || e instanceof SpecError) throw new SpecError(`${p.label || p.shape}: ${e.message}`)
      throw e
    }
  }
  if (!adds.length) throw new SpecError('Modelul nu are nicio piesă (verificați „count”).')
  let solid = T(Manifold.union(adds))
  if (subs.length) solid = T(solid.subtract(T(Manifold.union(subs))))
  if (solid.isEmpty()) throw new SpecError('Scăderile au eliminat tot modelul.')
  // pe platou (z = 0), centrat
  const b = solid.boundingBox()
  return T(solid.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]]))
}

function withSolid<R>(spec: FreeSpec, params: Params, f: (s: Solid) => R): R {
  const made: { delete(): void }[] = []
  try { return f(buildSolid(spec, params, (s) => { made.push(s); return s })) } finally { for (const m of made) m.delete() }
}

function buildFreeSolidCheck(spec: FreeSpec) { withSolid(spec, specDefaults(spec), () => undefined) }

const cache = new Map<string, Vec3[][]>()
/** Triunghiurile modelului pentru parametrii dați (cu cache — sliderele recalculează des). */
export function buildFree(spec: FreeSpec, params: Params): Vec3[][] {
  const k = JSON.stringify([spec.parts, spec.limits, spec.params.map((p) => p.key), params])
  const hit = cache.get(k)
  if (hit) return hit
  const tris = withSolid(spec, params, solidTriangles)
  if (cache.size > 40) cache.delete(cache.keys().next().value!)
  cache.set(k, tris)
  return tris
}

/** Un model liber văzut ca șablon → paginile, estimările, comenzile și STL-ul existente merg neschimbate. */
export function specTemplate(spec: FreeSpec, name: string, material?: string): Template {
  const params: ParamDef[] = spec.params.map((p) => ({
    key: p.key, label: p.label, unit: p.unit, min: p.min, max: p.max,
    step: p.unit === 'mm' ? (p.max - p.min > 100 ? 1 : 0.5) : 1,
    default: p.value,
    aliases: [...new Set([normalize(p.label), ...normalize(p.label).split(' ').filter((w) => w.length > 2), p.key.toLowerCase()])],
  }))
  return {
    id: FREE_TEMPLATE_ID, name, keywords: [], description: spec.description || 'Model liber',
    params,
    build: (p) => [{ kind: 'mesh', tris: buildFree(spec, p) }],
    functional: spec.functional,
    material: (MATERIAL_IDS as string[]).includes(material ?? '') ? (material as MaterialId) : 'PLA',
    supports: () => spec.supports,
    orientation: spec.orientation,
  }
}
