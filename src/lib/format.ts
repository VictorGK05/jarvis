import { startOfDay } from '../data/logic/tasks'

const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă']
const LUNI_SCURT = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAY = 86400000

/** Termen lizibil: „azi 17:00”, „mâine”, „ieri”, „vineri”, „20 dec”. */
export function formatDue(dueAt: number, hasTime: boolean, now: number = Date.now()): string {
  const diff = Math.round((startOfDay(dueAt) - startOfDay(now)) / DAY)
  const d = new Date(dueAt)
  let day: string
  if (diff === 0) day = 'azi'
  else if (diff === 1) day = 'mâine'
  else if (diff === -1) day = 'ieri'
  else if (diff > 1 && diff < 7) day = ZILE[d.getDay()]!
  else day = `${d.getDate()} ${LUNI_SCURT[d.getMonth()]}`
  if (!hasTime) return day
  return `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Valori pentru <input type="date"> / <input type="time"> și înapoi. */
export function toDateInput(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function toTimeInput(t: number): string {
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export function fromInputs(date: string, time: string): number | undefined {
  if (!date) return undefined
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time ? time.split(':').map(Number) : [0, 0]
  return new Date(y!, m! - 1, d!, hh ?? 0, mm ?? 0).getTime()
}

/** „1 task”, „5 taskuri”, „20 de taskuri” */
export const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : n % 100 >= 20 || (n >= 100 && n % 100 === 0) ? `de ${many}` : many}`
