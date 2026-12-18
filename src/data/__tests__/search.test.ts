import { describe, expect, it } from 'vitest'
import type { Design3D, Habit, Note, Project, Task } from '../models'
import { searchAll, snippet } from '../logic/search'

const base = { createdAt: 0, updatedAt: 0 }
const task = (id: string, title: string, over: Partial<Task> = {}): Task => ({ ...base, id, title, notes: '', priority: 2, hasTime: false, subtasks: [], done: false, ...over })
const data = {
  projects: [{ ...base, id: 'p1', name: 'Kuma', color: '#fff', status: 'activ', description: 'Magazinul Kuma.' }] as Project[],
  tasks: [task('t1', 'Comandă cutii', { projectId: 'p1' }), task('t2', 'Cumpără filament PETG'), task('t3', 'Sun la bancă', { done: true })],
  notes: [{ ...base, id: 'n1', title: 'Idei Roblox', body: 'O rază care micșorează **animalele** din joc.', tags: ['joc'], pinned: false }] as Note[],
  habits: [{ ...base, id: 'h1', name: 'Citit', icon: '📚', color: '#fff', targetDays: [1], archived: false }] as Habit[],
  designs: [{ ...base, id: 'd1', name: 'Cutie filament', templateId: 'cutie', params: {}, material: 'PLA', infill: 15, versions: [] }] as Design3D[],
}

describe('căutare globală', () => {
  it('fără diacritice, în toate modulele', () => {
    const r = searchAll(data, 'filament')
    expect(r.map((x) => x.kind).sort()).toEqual(['design', 'task'])
    expect(searchAll(data, 'animale')[0]).toMatchObject({ kind: 'note', path: '/notite/n1' })
    expect(searchAll(data, 'banca')[0]).toMatchObject({ kind: 'task', done: true })
    expect(searchAll(data, 'citit')[0]).toMatchObject({ kind: 'habit', title: '📚 Citit' })
  })

  it('toate cuvintele trebuie găsite; titlul primează', () => {
    expect(searchAll(data, 'kuma cutii').map((x) => x.id)).toEqual(['t1'])
    expect(searchAll(data, 'kuma')[0]!.kind).toBe('project')
    expect(searchAll(data, 'kuma xyz')).toEqual([])
    expect(searchAll(data, '   ')).toEqual([])
  })

  it('tolerează o greșeală', () => {
    expect(searchAll(data, 'filamnet').map((x) => x.id)).toContain('t2')
    expect(searchAll(data, 'robox')[0]!.id).toBe('n1')
  })

  it('fragment în jurul potrivirii', () => {
    expect(snippet('O rază care micșorează **animalele** din joc.', ['animalele'])).toBe('O rază care micșorează animalele din joc.')
    const long = `${'a '.repeat(60)}ținta ${'b '.repeat(60)}`
    expect(snippet(long, ['tinta'])).toMatch(/^….*ținta.*…$/)
  })
})
