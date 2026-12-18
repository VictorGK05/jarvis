import type { FocusSession } from '../models'
import { addDays, dateKey } from './habits'

/** Milisecunde rămase din sesiune (0 dacă s-a terminat). */
export const remainingMs = (s: FocusSession, now: number) => Math.max(0, s.startedAt + s.plannedMin * 60000 - now)

/** „24:59” */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const sec = total % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/** Minute lucrate (sesiunile încheiate) pe o zi. */
export const minutesOn = (sessions: FocusSession[], day: string) =>
  sessions.filter((s) => s.endedAt !== undefined && dateKey(s.startedAt) === day).reduce((n, s) => n + s.durationMin, 0)

export interface WeekStats {
  /** luni → duminică */
  days: { date: string; label: string; minutes: number }[]
  total: number
  sessions: number
  completed: number
  /** pe ce s-a lucrat cel mai mult */
  top: { label: string; minutes: number }[]
}

const LABELS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D']

/** Statistici pentru săptămâna curentă (luni → duminică). */
export function weekStats(sessions: FocusSession[], now: number): WeekStats {
  const monday = addDays(now, -((new Date(now).getDay() + 6) % 7))
  const days = LABELS.map((label, i) => {
    const date = dateKey(addDays(monday, i))
    return { date, label, minutes: minutesOn(sessions, date) }
  })
  const keys = new Set(days.map((d) => d.date))
  const week = sessions.filter((s) => s.endedAt !== undefined && keys.has(dateKey(s.startedAt)))
  const byLabel = new Map<string, number>()
  for (const s of week) byLabel.set(s.label, (byLabel.get(s.label) ?? 0) + s.durationMin)
  return {
    days,
    total: days.reduce((n, d) => n + d.minutes, 0),
    sessions: week.length,
    completed: week.filter((s) => s.completed).length,
    top: [...byLabel].map(([label, minutes]) => ({ label, minutes })).filter((x) => x.minutes > 0).sort((a, b) => b.minutes - a.minutes).slice(0, 3),
  }
}

/** „1 h 25 min” / „40 min” */
export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}
