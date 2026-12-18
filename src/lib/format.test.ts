import { describe, expect, it } from 'vitest'
import { formatDue, fromInputs, toDateInput, toTimeInput } from './format'

const at = (d: number, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime()
const NOW = at(14, 12) // luni

describe('formatDue', () => {
  it('azi cu oră', () => expect(formatDue(at(14, 17), true, NOW)).toBe('azi 17:00'))
  it('mâine', () => expect(formatDue(at(15), false, NOW)).toBe('mâine'))
  it('ieri', () => expect(formatDue(at(13), false, NOW)).toBe('ieri'))
  it('zi din săptămână', () => expect(formatDue(at(18), false, NOW)).toBe('vineri'))
  it('dată', () => expect(formatDue(at(28), false, NOW)).toBe('28 dec'))
})

describe('inputs', () => {
  it('dus-întors', () => {
    const t = at(20, 9, 5)
    expect(fromInputs(toDateInput(t), toTimeInput(t))).toBe(t)
    expect(fromInputs('', '10:00')).toBeUndefined()
  })
})

import { pl } from './format'
describe('plural', () => {
  it('română', () => {
    expect([1, 5, 19, 20, 101, 120, 200].map((n) => pl(n, 'task', 'taskuri'))).toEqual(['1 task', '5 taskuri', '19 taskuri', '20 de taskuri', '101 taskuri', '120 de taskuri', '200 de taskuri'])
  })
})
