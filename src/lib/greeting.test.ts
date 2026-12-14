import { describe, expect, it } from 'vitest'
import { formatDateRo, greetingFor } from './greeting'

const at = (h: number) => new Date(2026, 11, 14, h, 0)

describe('greetingFor', () => {
  it('dimineața', () => expect(greetingFor(at(7))).toBe('Bună dimineața'))
  it('ziua', () => expect(greetingFor(at(14))).toBe('Bună ziua'))
  it('seara', () => expect(greetingFor(at(20))).toBe('Bună seara'))
  it('noaptea', () => expect(greetingFor(at(2))).toBe('Încă treaz'))
})

describe('formatDateRo', () => {
  it('formatează data în română', () => expect(formatDateRo(new Date(2026, 11, 14))).toBe('luni, 14 decembrie'))
})
