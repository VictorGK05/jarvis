import { describe, expect, it } from 'vitest'
import { createLocalRepos } from '../local'
import { JarvisDB } from '../local/db'
import { formatClock, formatMinutes, remainingMs, weekStats } from '../logic/focus'

const NOW = new Date(2026, 11, 18, 10).getTime() // vineri

describe('focus', () => {
  it('pornire, sesiune activă, oprire devreme, a doua pornire o închide pe prima', async () => {
    let t = NOW
    const r = createLocalRepos(new JarvisDB('focus-1'), () => t)
    const s = await r.focus.start({ plannedMin: 25, label: 'Scriptul razei' })
    expect((await r.focus.active())?.id).toBe(s.id)
    t += 10 * 60000
    expect(remainingMs(s, t)).toBe(15 * 60000)
    const done = await r.focus.finish(s.id, false)
    expect(done).toMatchObject({ durationMin: 10, completed: false })
    expect(await r.focus.active()).toBeUndefined()
    const a = await r.focus.start({ plannedMin: 25 })
    t += 5 * 60000
    const b = await r.focus.start({ plannedMin: 50 })
    expect((await r.focus.get(a.id))!.durationMin).toBe(5)
    expect((await r.focus.active())!.id).toBe(b.id)
    t += 90 * 60000
    expect((await r.focus.finish(b.id, true)).durationMin).toBe(50)
  })

  it('statistici săptămânale', async () => {
    let t = new Date(2026, 11, 14, 9).getTime() // luni
    const r = createLocalRepos(new JarvisDB('focus-2'), () => t)
    const s1 = await r.focus.start({ plannedMin: 25, label: 'Roblox' }); await r.focus.finish(s1.id, true)
    t = new Date(2026, 11, 18, 9).getTime()
    const s2 = await r.focus.start({ plannedMin: 50, label: 'Kuma' }); await r.focus.finish(s2.id, true)
    t = new Date(2026, 11, 7, 9).getTime() // săptămâna trecută
    const s3 = await r.focus.start({ plannedMin: 25, label: 'Vechi' }); await r.focus.finish(s3.id, true)
    const w = weekStats(await r.focus.list(), NOW)
    expect(w.days.map((d) => d.minutes)).toEqual([25, 0, 0, 0, 50, 0, 0])
    expect(w).toMatchObject({ total: 75, sessions: 2, completed: 2 })
    expect(w.top[0]).toEqual({ label: 'Kuma', minutes: 50 })
  })

  it('formatare', () => {
    expect(formatClock(25 * 60000)).toBe('25:00')
    expect(formatClock(61500)).toBe('01:02')
    expect(formatMinutes(40)).toBe('40 min')
    expect(formatMinutes(85)).toBe('1 h 25 min')
    expect(formatMinutes(120)).toBe('2 h')
  })
})
