import { describe, expect, it } from 'vitest'
import type { Habit, HabitLog } from '../models'
import { bestStreak, completionRate, currentStreak, dateKey, dueToday, heatmap } from '../logic/habits'
import { createLocalRepos } from '../local'
import { JarvisDB } from '../local/db'

const NOW = new Date(2026, 11, 18, 12).getTime() // vineri
const ALL = [0, 1, 2, 3, 4, 5, 6]
const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'h', name: 'Sport', icon: '💪', color: '#00e5ff', targetDays: ALL, archived: false,
  createdAt: new Date(2026, 9, 1).getTime(), updatedAt: 0, ...over,
})
const logs = (...days: number[]): HabitLog[] =>
  days.map((d, i) => ({ id: `l${i}`, habitId: 'h', date: dateKey(new Date(2026, 11, d, 9).getTime()), createdAt: 0, updatedAt: 0 }))

describe('logica obiceiurilor', () => {
  it('serie zilnică: azi nebifat nu rupe seria', () => {
    expect(currentStreak(habit(), logs(15, 16, 17), NOW)).toBe(3)
    expect(currentStreak(habit(), logs(15, 16, 17, 18), NOW)).toBe(4)
    expect(currentStreak(habit(), logs(15, 17), NOW)).toBe(1)
    expect(currentStreak(habit(), logs(10), NOW)).toBe(0)
  })

  it('serie pe zile-țintă (L/Mi/V) sare peste celelalte zile', () => {
    const h = habit({ targetDays: [1, 3, 5] })
    // L 14, Mi 16, V 18
    expect(currentStreak(h, logs(14, 16, 18), NOW)).toBe(3)
    expect(currentStreak(h, logs(11, 14, 16), NOW)).toBe(3) // V 11 → L 14 → Mi 16, azi (V) încă deschis
    expect(currentStreak(h, logs(11, 16), NOW)).toBe(1)
  })

  it('cea mai bună serie și procent', () => {
    expect(bestStreak(habit(), logs(1, 2, 3, 4, 10, 11))).toBe(4)
    expect(completionRate(habit(), logs(18, 17, 16), NOW, 10)).toBe(30)
    expect(completionRate(habit({ targetDays: [5] }), logs(18, 11), NOW, 14)).toBe(100)
  })

  it('heatmap 12 săptămâni, ultima coloană conține azi', () => {
    const m = heatmap(habit(), logs(18), NOW)
    expect(m).toHaveLength(12)
    expect(m[11]![4]).toMatchObject({ date: '2026-12-18', done: true, future: false })
    expect(m[11]![5]!.future).toBe(true)
    expect(m[0]![0]!.date).toBe('2026-09-28')
  })

  it('obiceiurile de azi', () => {
    expect(dueToday([habit(), habit({ id: 'x', targetDays: [1] }), habit({ id: 'y', archived: true })], NOW).map((h) => h.id)).toEqual(['h'])
  })

  it('repo: bifare idempotentă, debifare, re-bifare', async () => {
    const r = createLocalRepos(new JarvisDB('habits-1'), () => NOW)
    const h = await r.habits.create({ name: 'Citit', icon: '📚', color: '#ffb627', targetDays: ALL, archived: false })
    expect((await r.habitLogs.check(h.id, '2026-12-18')).created).toBe(true)
    expect((await r.habitLogs.check(h.id, '2026-12-18')).created).toBe(false)
    expect(await r.habitLogs.list()).toHaveLength(1)
    await r.habitLogs.uncheck(h.id, '2026-12-18')
    expect(await r.habitLogs.list()).toHaveLength(0)
    await r.habitLogs.check(h.id, '2026-12-18')
    expect(await r.habitLogs.list()).toHaveLength(1)
  })
})

describe('procent pentru obicei nou', () => {
  it('nu numără zilele dinainte de creare', () => {
    expect(completionRate(habit({ createdAt: NOW - 3600000 }), logs(18), NOW)).toBe(100)
  })
})
