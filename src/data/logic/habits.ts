import type { Habit, HabitLog } from '../models'

const DAY = 86400000

/** YYYY-MM-DD în ora locală. */
export function dateKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Mutare cu N zile (pe calendar, sigur la schimbarea orei). */
export function addDays(ms: number, n: number): number {
  const d = new Date(ms)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

export const isTargetDay = (h: Habit, ms: number) => h.targetDays.includes(new Date(ms).getDay())

/** Datele bifate ale unui obicei. */
export const doneDates = (habitId: string, logs: HabitLog[]) =>
  new Set(logs.filter((l) => l.habitId === habitId && !l.deletedAt).map((l) => l.date))

/**
 * Seria curentă: zile-țintă consecutive bifate, mergând înapoi de azi.
 * Azi nebifat NU rupe seria (ziua nu s-a terminat). Zilele care nu sunt țintă se sar.
 */
export function currentStreak(h: Habit, logs: HabitLog[], now: number): number {
  const done = doneDates(h.id, logs)
  if (!h.targetDays.length) return 0
  let streak = 0
  let day = now
  if (!done.has(dateKey(day))) day = addDays(day, -1)
  for (let i = 0; i < 3660; i++, day = addDays(day, -1)) {
    if (day < h.createdAt - DAY && !done.has(dateKey(day))) break
    if (!isTargetDay(h, day)) { if (done.has(dateKey(day))) streak++; continue }
    if (!done.has(dateKey(day))) break
    streak++
  }
  return streak
}

/** Cea mai lungă serie din istoric. */
export function bestStreak(h: Habit, logs: HabitLog[]): number {
  const done = [...doneDates(h.id, logs)].sort()
  if (!done.length) return 0
  const set = new Set(done)
  let best = 0
  let run = 0
  const [y, m, d] = done[0]!.split('-').map(Number)
  let day = new Date(y!, m! - 1, d!).getTime()
  const last = done.at(-1)!
  while (dateKey(day) <= last) {
    if (set.has(dateKey(day))) best = Math.max(best, ++run)
    else if (isTargetDay(h, day)) run = 0
    day = addDays(day, 1)
  }
  return best
}

/** Procentul de zile-țintă bifate în ultimele `days` zile (inclusiv azi). */
export function completionRate(h: Habit, logs: HabitLog[], now: number, days = 30): number {
  const done = doneDates(h.id, logs)
  let target = 0
  let hit = 0
  for (let i = 0; i < days; i++) {
    const day = addDays(now, -i)
    if (i > 0 && dateKey(day) < dateKey(h.createdAt)) break
    if (!isTargetDay(h, day)) continue
    target++
    if (done.has(dateKey(day))) hit++
  }
  return target ? Math.round((hit / target) * 100) : 0
}

export interface HeatCell { date: string; done: boolean; target: boolean; future: boolean }

/**
 * Hartă de activitate: `weeks` coloane × 7 rânduri (luni → duminică), ultima coloană = săptămâna curentă.
 */
export function heatmap(h: Habit, logs: HabitLog[], now: number, weeks = 12): HeatCell[][] {
  const done = doneDates(h.id, logs)
  const mondayOffset = (new Date(now).getDay() + 6) % 7
  const start = addDays(now, -mondayOffset - (weeks - 1) * 7)
  const today = dateKey(now)
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const ms = addDays(start, w * 7 + d)
      const date = dateKey(ms)
      return { date, done: done.has(date), target: isTargetDay(h, ms), future: date > today }
    }),
  )
}

/** Obiceiurile active de azi (țintă azi). */
export const dueToday = (habits: Habit[], now: number) => habits.filter((h) => !h.archived && isTargetDay(h, now))
