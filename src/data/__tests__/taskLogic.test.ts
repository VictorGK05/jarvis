import { describe, expect, it } from 'vitest'
import { filterTasks, isOverdue, nextOccurrence, projectProgress, sortTasks } from '../logic/tasks'
import type { Task } from '../models'

const at = (d: number, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime() // decembrie 2026; 14 = luni
const NOW = at(14, 12)
let i = 0
const mk = (over: Partial<Task>): Task => ({
  id: `t${i++}`, createdAt: 0, updatedAt: 0, title: 't', notes: '', priority: 2, hasTime: false,
  subtasks: [], done: false, ...over,
})

describe('nextOccurrence', () => {
  it('zilnic → a doua zi, aceeași oră', () => {
    expect(nextOccurrence(at(14, 8), { kind: 'zilnic' }, NOW)).toBe(at(15, 8))
  })
  it('zilnic rămas în urmă → mâine, nu ziua de după termen', () => {
    expect(nextOccurrence(at(10, 8), { kind: 'zilnic' }, NOW)).toBe(at(15, 8))
  })
  it('săptămânal luni+joi, de luni → joi', () => {
    expect(nextOccurrence(at(14, 18), { kind: 'saptamanal', days: [1, 4] }, NOW)).toBe(at(17, 18))
  })
  it('săptămânal doar luni → luni viitoare', () => {
    expect(nextOccurrence(at(14, 18), { kind: 'saptamanal', days: [1] }, NOW)).toBe(at(21, 18))
  })
})

describe('filterTasks', () => {
  const tasks = [
    mk({ title: 'restant', dueAt: at(12) }),
    mk({ title: 'azi', dueAt: at(14, 17), hasTime: true }),
    mk({ title: 'mâine', dueAt: at(15) }),
    mk({ title: 'fără termen' }),
    mk({ title: 'gata', done: true, doneAt: 5 }),
  ]
  const titles = (v: Parameters<typeof filterTasks>[1]) => filterTasks(tasks, v, NOW).map((t) => t.title)
  it('azi include restanțele', () => expect(titles('azi')).toEqual(['restant', 'azi']))
  it('următoarele', () => expect(titles('urmatoarele')).toEqual(['mâine']))
  it('toate = nefinalizate', () => expect(titles('toate')).toHaveLength(4))
  it('finalizate', () => expect(titles('finalizate')).toEqual(['gata']))
})

describe('sortTasks / isOverdue / projectProgress', () => {
  it('termen apropiat primul, apoi prioritate', () => {
    const s = sortTasks([mk({ title: 'b', priority: 3 }), mk({ title: 'a', priority: 1 }), mk({ title: 'c', dueAt: at(20) })])
    expect(s.map((t) => t.title)).toEqual(['c', 'a', 'b'])
  })
  it('restant: fără oră → doar dacă ziua a trecut', () => {
    expect(isOverdue(mk({ dueAt: at(14) }), NOW)).toBe(false)
    expect(isOverdue(mk({ dueAt: at(13) }), NOW)).toBe(true)
    expect(isOverdue(mk({ dueAt: at(14, 9), hasTime: true }), NOW)).toBe(true)
  })
  it('progres proiect', () => {
    const t = [mk({ projectId: 'p', done: true }), mk({ projectId: 'p' }), mk({ projectId: 'q' })]
    expect(projectProgress(t, 'p')).toEqual({ done: 1, total: 2, percent: 50 })
    expect(projectProgress(t, 'x').percent).toBe(0)
  })
})
