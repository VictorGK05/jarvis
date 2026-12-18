import type { DesignChange } from '../brain/types'
import { normalize } from '../lib/text'
import { clampParam, type ParamDef, type Params, type Template } from './templates'

const GROUPS = [
  ['grosime', 'grosimea', 'gros', 'groasa', 'perete', 'pereti', 'peretii'],
  ['inaltime', 'inaltimea', 'inalt', 'inalta'],
  ['latime', 'latimea', 'lat', 'lata'],
  ['lungime', 'lungimea', 'lung', 'lunga'],
]

/** Parametrul șablonului numit prin `dim` (alias exact, apoi sinonime din același grup). */
export function resolveParam(t: Template, dim: string): ParamDef | undefined {
  const d = normalize(dim)
  const exact = t.params.find((p) => p.aliases.includes(d))
  if (exact) return exact
  const group = GROUPS.find((g) => g.includes(d))
  return group ? t.params.find((p) => p.aliases.some((a) => group.includes(a))) : undefined
}

export interface ChangeLine { label: string; from: number; to: number; unit: string; clamped: boolean }

export interface ApplyResult {
  params: Params
  infill: number
  lines: ChangeLine[]
  /** cuvinte pe care șablonul nu le are */
  unknown: string[]
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Aplică modificările cerute pe parametri (cu limite). */
export function applyChanges(t: Template, params: Params, infill: number, changes: DesignChange[]): ApplyResult {
  const next = { ...params }
  const lines: ChangeLine[] = []
  const unknown: string[] = []
  let fill = infill
  const setP = (p: ParamDef, raw: number) => {
    const from = next[p.key]!
    const to = clampParam(p, raw)
    next[p.key] = to
    lines.push({ label: p.label, from, to, unit: p.unit, clamped: Math.abs(to - r2(raw)) > p.step / 2 })
  }
  for (const c of changes) {
    if (c.kind === 'infill') {
      const to = Math.max(0, Math.min(100, Math.round(c.value)))
      lines.push({ label: 'Umplutură', from: fill, to, unit: '%', clamped: to !== Math.round(c.value) })
      fill = to
      continue
    }
    if (c.kind === 'scale') {
      for (const p of t.params) if (p.unit === 'mm' && p.key !== 't') setP(p, next[p.key]! * c.factor)
      continue
    }
    const p = resolveParam(t, c.dim)
    if (!p) { unknown.push(c.dim); continue }
    if (c.kind === 'set') setP(p, c.value)
    else if (c.kind === 'delta') setP(p, next[p.key]! + c.value)
    else if (c.kind === 'pct') setP(p, next[p.key]! * (1 + c.value / 100))
    else if (c.kind === 'toggle') {
      if (p.unit !== 'da/nu') { unknown.push(c.dim); continue }
      setP(p, c.on ? 1 : 0)
    }
  }
  return { params: next, infill: fill, lines, unknown }
}

const fmt = (v: number, unit: string) => (unit === 'da/nu' ? (v ? 'da' : 'nu') : `${String(v).replace('.', ',')}${unit === '°' ? '°' : unit === '%' ? '%' : unit === 'buc' ? '' : ' mm'}`)

/** „Înălțime: 40 mm → 60 mm” */
export function describeLine(l: ChangeLine): string {
  return `${l.label}: ${fmt(l.from, l.unit)} → ${fmt(l.to, l.unit)}${l.clamped ? ' (limita șablonului)' : ''}`
}
