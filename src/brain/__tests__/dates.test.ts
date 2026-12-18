import { describe, expect, it } from 'vitest'
import { parseDate } from '../dates'
import { tokenize } from '../tokens'

// Luni, 14 decembrie 2026, ora 10:00
const NOW = new Date(2026, 11, 14, 10, 0).getTime()
const at = (mo: number, d: number, h = 0, mi = 0, y = 2026) => new Date(y, mo, d, h, mi).getTime()
const p = (s: string, now = NOW) => parseDate(tokenize(s).norm, now)

describe('parseDate', () => {
  it.each([
    ['mâine la 5', at(11, 15, 17), true],
    ['maine la 5 dimineata', at(11, 15, 5), true],
    ['poimâine dimineață', at(11, 16, 9), true],
    ['vineri', at(11, 18), false],
    ['vinerea viitoare', at(11, 25), false],
    ['luni', at(11, 21), false],
    ['peste 2 ore', NOW + 2 * 3600_000, true],
    ['peste o oră', NOW + 3600_000, true],
    ['peste 30 de minute', NOW + 30 * 60_000, true],
    ['peste douăzeci și cinci de minute', NOW + 25 * 60_000, true],
    ['peste 3 zile', NOW + 3 * 86400_000, false],
    ['pe 20 decembrie', at(11, 20), false],
    ['20 decembrie la 18:30', at(11, 20, 18, 30), true],
    ['pe 5 ianuarie', at(0, 5, 0, 0, 2027), false],
    ['20.12', at(11, 20), false],
    ['pe 3', at(0, 3, 0, 0, 2027), false],
    ['diseară', at(11, 14, 19), true],
    ['azi la ora 17', at(11, 14, 17), true],
    ['la 9', at(11, 14, 21), true], // spus la 10 dimineața → 21:00 azi
    ['la 11', at(11, 14, 11), true],
    ['mâine la 5 și jumătate', at(11, 15, 17, 30), true],
    ['mâine la 8 fără un sfert seara', at(11, 15, 19, 45), true],
    ['săptămâna viitoare', at(11, 21), false],
    ['mâine seară', at(11, 15, 19), true],
    ['joi la prânz', at(11, 17, 13), true],
  ])('%s', (text, expected, hasTime) => {
    const r = p(text)
    expect(r.at).toBe(expected)
    expect(r.hasTime).toBe(hasTime)
  })

  it('fără dată → nimic', () => expect(p('cumpără lapte').at).toBeUndefined())
  it('„la bancă” nu e oră', () => expect(p('sună la bancă').at).toBeUndefined())
  it('marchează cuvintele folosite', () => {
    const t = tokenize('sun la bancă mâine la 5')
    const r = parseDate(t.norm, NOW)
    expect(t.orig.filter((_, i) => !r.used[i]).join(' ')).toBe('sun la bancă')
  })
})
