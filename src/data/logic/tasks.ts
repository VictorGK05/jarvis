import type { Recurrence, Task } from '../models'

const DAY = 24 * 60 * 60 * 1000

export function startOfDay(t: number | Date): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
export function endOfDay(t: number | Date): number {
  return startOfDay(t) + DAY - 1
}

/**
 * Următoarea apariție a unui task recurent, după termenul curent (sau după `now` dacă a rămas în urmă).
 * Păstrează ora din termenul inițial.
 */
export function nextOccurrence(dueAt: number, rec: Recurrence, now: number = Date.now()): number {
  const base = new Date(dueAt)
  const candidate = new Date(Math.max(dueAt, startOfDay(now)))
  candidate.setHours(base.getHours(), base.getMinutes(), 0, 0)
  for (let i = 1; i <= 14; i++) {
    const c = new Date(candidate)
    c.setDate(c.getDate() + i)
    if (rec.kind === 'zilnic') {
      if (c.getTime() > dueAt) return c.getTime()
    } else if (rec.days.includes(c.getDay()) && c.getTime() > dueAt) {
      return c.getTime()
    }
  }
  // săptămânal fără zile valide → peste o săptămână
  return dueAt + 7 * DAY
}

export type TaskView = 'azi' | 'urmatoarele' | 'toate' | 'finalizate'

/** Filtrează după vizualizare. „Azi” include și restanțele și taskurile fără termen marcate prioritate mare. */
export function filterTasks(tasks: Task[], view: TaskView, now: number = Date.now()): Task[] {
  const eod = endOfDay(now)
  switch (view) {
    case 'azi':
      return tasks.filter((t) => !t.done && t.dueAt !== undefined && t.dueAt <= eod)
    case 'urmatoarele':
      return tasks.filter((t) => !t.done && t.dueAt !== undefined && t.dueAt > eod)
    case 'toate':
      return tasks.filter((t) => !t.done)
    case 'finalizate':
      return tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
  }
}

/** Sortare: cu termen înainte (cel mai apropiat primul), apoi prioritate, apoi cele mai noi. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const ad = a.dueAt ?? Infinity
    const bd = b.dueAt ?? Infinity
    if (ad !== bd) return ad - bd
    if (a.priority !== b.priority) return a.priority - b.priority
    return b.createdAt - a.createdAt
  })
}

export function isOverdue(t: Task, now: number = Date.now()): boolean {
  if (t.done || t.dueAt === undefined) return false
  return t.hasTime ? t.dueAt < now : t.dueAt < startOfDay(now)
}

/** Progres proiect: % taskuri finalizate (subtaskurile nu contează separat). */
export function projectProgress(tasks: Task[], projectId: string): { done: number; total: number; percent: number } {
  const mine = tasks.filter((t) => t.projectId === projectId)
  const done = mine.filter((t) => t.done).length
  return { done, total: mine.length, percent: mine.length ? Math.round((done / mine.length) * 100) : 0 }
}
