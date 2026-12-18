import { beforeEach, describe, expect, it, vi } from 'vitest'
import { advice, dayLabel, describe as describeCode, getForecast, parseOpenMeteo, weatherReply, willRain, willSnow } from '../weather'

import { SAMPLE } from './sample'

const F = parseOpenMeteo(SAMPLE, 1000)

describe('vreme', () => {
  beforeEach(() => localStorage.clear())

  it('parsează răspunsul Open-Meteo', () => {
    expect(F.daily).toHaveLength(7)
    expect(F.current.temp).toBe(2.4)
    expect(F.daily[1]!.precipProb).toBe(85)
    expect(F.hourly).toHaveLength(2)
  })

  it('descrie codurile WMO în română', () => {
    expect(describeCode(0).text).toBe('senin')
    expect(describeCode(63).text).toBe('ploaie')
    expect(describeCode(75).text).toBe('ninsoare abundentă')
    expect(describeCode(95).text).toBe('furtună')
  })

  it('ploaie / zăpadă / sfaturi', () => {
    expect(willRain(F.daily[1]!)).toBe(true)
    expect(willRain(F.daily[3]!)).toBe(false)
    expect(willSnow(F.daily[2]!)).toBe(true)
    expect(advice(F.daily[1]!)).toContain('Luați umbrela.')
    expect(advice(F.daily[2]!).join(' ')).toMatch(/ninge.*Ger|Ger/)
    expect(advice(F.daily[4]!).join(' ')).toContain('Cald')
    expect(advice(F.daily[3]!).join(' ')).toContain('polei')
  })

  it('etichete zile', () => {
    expect(dayLabel(0, '2026-12-14')).toBe('azi')
    expect(dayLabel(1, '2026-12-15')).toBe('mâine')
    expect(dayLabel(4, '2026-12-18')).toBe('vineri')
  })

  it('răspunsuri Jarvis', () => {
    expect(weatherReply(F, 0, 'general')).toMatch(/Acum în Roman sunt 2 grade, resimțite ca -1, înnorat/)
    expect(weatherReply(F, 1, 'ploaie')).toMatch(/^Da, domnule, mâine .*85%/)
    expect(weatherReply(F, 3, 'ploaie')).toMatch(/Nu pare să plouă/)
    expect(weatherReply(F, 2, 'zapada')).toMatch(/ninge \(~5 cm\)/)
    expect(weatherReply(F, 4, 'general', 'Vic')).toMatch(/^Vineri în Roman: parțial noros, între 18 și 30/)
  })

  it('cache 30 min și fallback offline', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(SAMPLE)))
    await getForecast({ fetchFn, now: 0 })
    await getForecast({ fetchFn, now: 10 * 60000 })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    const fail = vi.fn(async () => { throw new Error('offline') })
    const f = await getForecast({ fetchFn: fail as unknown as typeof fetch, now: 60 * 60000 })
    expect(f.daily).toHaveLength(7)
    localStorage.clear()
    await expect(getForecast({ fetchFn: fail as unknown as typeof fetch })).rejects.toThrow()
  })
})
