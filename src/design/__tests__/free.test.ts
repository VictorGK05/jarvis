import { beforeAll, describe, expect, it } from 'vitest'
import { evalExpr, ExprError } from '../expr'
import { loadCsg } from '../csg'
import { buildFree, SpecError, specDefaults, specTemplate, validateSpec, type FreePart } from '../free'
import { bounds, toSTL, volume } from '../geometry'
import { estimate } from '../estimate'
import { applyChanges } from '../apply'
import { newFreeDesign, templateFor } from '../designs'

const part = (p: Partial<FreePart>): Partial<FreePart> => ({ op: 'add', ...p })

/** Matriță: bloc din care se scade o sferă (cavitate) + 4 găuri de prindere. */
const MOULD = {
  description: 'Matriță pentru o bilă',
  params: [
    { key: 'L', label: 'Latura blocului', unit: 'mm', min: 30, max: 200, value: 60 },
    { key: 'H', label: 'Înălțime', unit: 'mm', min: 10, max: 100, value: 30 },
    { key: 'D', label: 'Diametrul bilei', unit: 'mm', min: 5, max: 80, value: 30 },
    { key: 'g', label: 'Gaură prindere', unit: 'mm', min: 2, max: 8, value: 4 },
  ],
  parts: [
    part({ label: 'bloc', shape: 'box', w: 'L', d: 'L', h: 'H' }),
    part({ label: 'cavitate', op: 'sub', shape: 'sphere', x: 'L/2', y: 'L/2', z: 'H', r: 'D/2' }),
    part({ label: 'găuri', op: 'sub', shape: 'cylinder', x: '6', y: '6', z: '-1', r: 'g/2', h: 'H+2', count: '2', dx: 'L-12' }),
    part({ label: 'găuri spate', op: 'sub', shape: 'cylinder', x: '6', y: 'L-6', z: '-1', r: 'g/2', h: 'H+2', count: '2', dx: 'L-12' }),
  ],
  functional: true, supports: false, orientation: 'Cavitatea în sus.', notes: ['Ungeți cavitatea înainte de turnare.'],
}

beforeAll(async () => { await loadCsg() })

describe('expresii', () => {
  it('aritmetică, parametri, funcții, grade, virgulă zecimală', () => {
    expect(evalExpr('L - 2*t', { L: 80, t: 2 })).toBe(76)
    expect(evalExpr('(L - t) / n + 1', { L: 100, t: 4, n: 3 })).toBe(33)
    expect(evalExpr('max(3, r/2)', { r: 10 })).toBe(5)
    expect(evalExpr('2^3', {})).toBe(8)
    expect(evalExpr('sin(30)', {})).toBeCloseTo(0.5)
    expect(evalExpr('2,5 * 2', {})).toBe(5)
    expect(evalExpr('-x', { x: 4 })).toBe(-4)
    expect(evalExpr('', {}, 7)).toBe(7)
  })
  it('respinge cod, parametri necunoscuți și împărțirea la zero', () => {
    expect(() => evalExpr('alert(1)', {})).toThrow(ExprError)
    expect(() => evalExpr('window.x', {})).toThrow(ExprError)
    expect(() => evalExpr('L * 2', {})).toThrow(/necunoscut/)
    expect(() => evalExpr('1/0', {})).toThrow(ExprError)
    expect(() => evalExpr('(1 + 2', {})).toThrow(ExprError)
  })
})

describe('model liber', () => {
  it('validează: piese/parametri invalizi eliminați, limite corectate', () => {
    const s = validateSpec({
      params: [{ key: 'L', label: 'Lungime', unit: 'mm', min: 500, max: 10, value: 2000 }, { key: 'bad key', value: 1 }, { key: 'L', value: 3 }],
      parts: [part({ shape: 'box', w: 'L', d: '10', h: '10' }), { shape: 'racheta' }],
    })
    expect(s.params).toHaveLength(1)
    expect(s.params[0]).toMatchObject({ min: 10, max: 500, value: 500 })
    expect(s.parts).toHaveLength(1)
    expect(() => validateSpec({ params: [], parts: [] })).toThrow(SpecError)
    expect(() => validateSpec({ params: [], parts: [part({ shape: 'box', w: 'X', d: '1', h: '1' })] })).toThrow(/necunoscut/)
    expect(() => validateSpec({ params: [], parts: [part({ shape: 'box', w: '-5', d: '1', h: '1' })] })).toThrow(/pozitiv/)
  })

  it('matriță: cavitate și găuri scăzute (volum corect), pe platou', () => {
    const s = validateSpec(MOULD)
    const tris = buildFree(s, specDefaults(s))
    const b = bounds(tris)
    expect(b.size[0]).toBeCloseTo(60, 1)
    expect(b.size[2]).toBeCloseTo(30, 1)
    expect(b.min[2]).toBeCloseTo(0, 3)
    const block = 60 * 60 * 30
    const half = (2 / 3) * Math.PI * 15 ** 3
    const holes = 4 * Math.PI * 2 * 2 * 30
    expect(volume(tris)).toBeGreaterThan((block - half - holes) * 0.98)
    expect(volume(tris)).toBeLessThan((block - half - holes) * 1.02)
  })

  it('prismă din contur, con, rotație și repetare', () => {
    const s = validateSpec({
      params: [{ key: 'n', label: 'Dinți', unit: 'buc', min: 1, max: 10, value: 4 }],
      parts: [
        part({ shape: 'prism', points: '0,0; 40,0; 0,30', h: '5' }),
        part({ shape: 'cone', x: '60', r: '10', r2: '0', h: '20' }),
        part({ shape: 'box', x: '0', y: '50', w: '5', d: '5', h: '10', count: 'n', dx: '10' }),
        part({ shape: 'cylinder', x: '0', y: '80', r: '3', h: '30', ry: '90' }),
      ],
    })
    const v = volume(buildFree(s, { n: 4 }))
    const v2 = volume(buildFree(s, { n: 6 }))
    expect(v2 - v).toBeCloseTo(2 * 250, -1)
  })

  it('se comportă ca un șablon: estimări, comenzi „mai înalt”, STL', () => {
    const s = validateSpec(MOULD)
    const d = { ...newFreeDesign(s, 'Matriță bilă', 'PETG'), id: 'x', createdAt: 0, updatedAt: 0 }
    const t = templateFor(d)!
    expect(t.params.map((p) => p.key)).toEqual(['L', 'H', 'D', 'g'])
    const e = estimate(t, d.params, 'PETG', d.infill)
    expect(e.grams).toBeGreaterThan(10)
    const r = applyChanges(t, d.params, d.infill, [{ kind: 'delta', dim: 'inaltime', value: 20 }] as never)
    expect(r.params.H).toBe(50)
    expect(toSTL(t.build(r.params).flatMap((p) => (p.kind === 'mesh' ? p.tris : []))).byteLength).toBeGreaterThan(1000)
    expect(specTemplate(s, 'x').material).toBe('PLA')
  })
})
