import { describe, expect, it } from 'vitest'
import { bounds, meshOf, partTriangles, signedVolume, surfaceArea, toSTL, SEGMENTS, type Part } from '../geometry'

const polyCircle = (r: number) => 0.5 * SEGMENTS * r * r * Math.sin((2 * Math.PI) / SEGMENTS)

describe('geometrie', () => {
  it.each<[string, Part, number]>([
    ['cutie', { kind: 'box', size: [10, 20, 30], at: [1, 2, 3] }, 6000],
    ['cilindru z', { kind: 'cyl', r: 5, h: 10, at: [0, 0, 0] }, polyCircle(5) * 10],
    ['cilindru x', { kind: 'cyl', r: 5, h: 10, at: [0, 0, 5], axis: 'x' }, polyCircle(5) * 10],
    ['tub', { kind: 'tube', r: 10, ri: 6, h: 4, at: [0, 0, 0] }, (polyCircle(10) - polyCircle(6)) * 4],
    ['prismă', { kind: 'prism', profile: [[0, 0], [10, 0], [0, 10]], x: 0, length: 5 }, 250],
    ['prismă (orar)', { kind: 'prism', profile: [[0, 0], [0, 10], [10, 0]], x: 0, length: 5 }, 250],
  ])('%s: volum corect și orientare spre exterior', (_, part, v) => {
    expect(signedVolume(partTriangles(part))).toBeCloseTo(v, 3)
  })

  it('arie, limite, STL binar', () => {
    const tris = meshOf([{ kind: 'box', size: [10, 10, 10], at: [0, 0, 0] }])
    expect(surfaceArea(tris)).toBeCloseTo(600)
    expect(bounds(tris).size).toEqual([10, 10, 10])
    const stl = toSTL(tris)
    expect(stl.byteLength).toBe(84 + 12 * 50)
    expect(new DataView(stl).getUint32(80, true)).toBe(12)
  })
})

import { renderBuffers } from '../geometry'
describe('date de randare', () => {
  it('centrează pe platou', () => {
    const { positions, size } = renderBuffers(meshOf([{ kind: 'box', size: [10, 20, 30], at: [5, 5, 5] }]))
    expect(positions.length).toBe(12 * 9)
    expect(size).toEqual([10, 20, 30])
    const xs = [...positions].filter((_, i) => i % 3 === 0)
    const zs = [...positions].filter((_, i) => i % 3 === 2)
    expect(Math.min(...xs)).toBe(-5)
    expect(Math.max(...xs)).toBe(5)
    expect(Math.min(...zs)).toBe(0)
  })
})
