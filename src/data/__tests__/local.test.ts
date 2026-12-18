import { describe, expect, it } from 'vitest'
import { JarvisDB } from '../local/db'
import { createLocalRepos } from '../local'
import { seedIfNeeded, INITIAL_PROJECTS } from '../seed'
import type { Task } from '../models'

let n = 0
function setup(start = new Date(2026, 11, 14, 10, 0).getTime()) {
  let clock = start
  const repos = createLocalRepos(new JarvisDB(`test-${n++}`), () => clock)
  return { repos, tick: (ms: number) => (clock += ms) }
}

const task = (over: Partial<Task> = {}) => ({
  title: 'Cumpără filament', notes: '', priority: 2 as const, hasTime: false,
  subtasks: [], done: false, ...over,
})

describe('adaptor local (Dexie)', () => {
  it('creează cu id UUID și timestamp-uri', async () => {
    const { repos } = setup()
    const t = await repos.tasks.create(task())
    expect(t.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(t.createdAt).toBe(t.updatedAt)
    expect(await repos.tasks.get(t.id)).toEqual(t)
  })

  it('update mărește updatedAt', async () => {
    const { repos, tick } = setup()
    const t = await repos.tasks.create(task())
    tick(1000)
    const u = await repos.tasks.update(t.id, { title: 'Filament PETG' })
    expect(u.title).toBe('Filament PETG')
    expect(u.updatedAt).toBeGreaterThan(t.updatedAt)
  })

  it('ștergerea e soft și se poate anula', async () => {
    const { repos } = setup()
    const t = await repos.tasks.create(task())
    await repos.tasks.remove(t.id)
    expect(await repos.tasks.list()).toHaveLength(0)
    expect(await repos.tasks.get(t.id)).toBeUndefined()
    await repos.tasks.restore(t.id)
    expect(await repos.tasks.list()).toHaveLength(1)
  })

  it('bifarea unui task recurent creează următoarea apariție', async () => {
    const { repos } = setup()
    const due = new Date(2026, 11, 14, 9, 0).getTime()
    const t = await repos.tasks.create(task({ dueAt: due, hasTime: true, recurrence: { kind: 'zilnic' },
      subtasks: [{ id: 's1', title: 'x', done: true }] }))
    const { task: done, next } = await repos.tasks.complete(t.id)
    expect(done.done).toBe(true)
    expect(next).toBeDefined()
    expect(new Date(next!.dueAt!).getDate()).toBe(15)
    expect(new Date(next!.dueAt!).getHours()).toBe(9)
    expect(next!.subtasks[0]!.done).toBe(false)
    expect(await repos.tasks.list()).toHaveLength(2)
  })

  it('uncomplete readuce taskul', async () => {
    const { repos } = setup()
    const t = await repos.tasks.create(task())
    await repos.tasks.complete(t.id)
    const u = await repos.tasks.uncomplete(t.id)
    expect(u.done).toBe(false)
    expect(u.doneAt).toBeUndefined()
  })

  it('setări: valori implicite + actualizare', async () => {
    const { repos } = setup()
    expect((await repos.settings.get()).displayName).toBe('Vic')
    await repos.settings.update({ voiceRate: 1.2 })
    expect((await repos.settings.get()).voiceRate).toBe(1.2)
  })

  it('proiectele inițiale se creează o singură dată', async () => {
    const { repos } = setup()
    await seedIfNeeded(repos)
    await seedIfNeeded(repos)
    const names = (await repos.projects.list()).map((p) => p.name).sort()
    expect(names).toEqual(INITIAL_PROJECTS.map((p) => p.name).sort())
  })

  it('watch primește schimbările live', async () => {
    const { repos } = setup()
    const seen: number[] = []
    const stop = repos.notes.watch((items) => seen.push(items.length))
    await new Promise((r) => setTimeout(r, 30))
    await repos.notes.create({ title: 'Idei', body: '', tags: [], pinned: false })
    await new Promise((r) => setTimeout(r, 50))
    stop()
    expect(seen[0]).toBe(0)
    expect(seen.at(-1)).toBe(1)
  })
})

describe('seed concurent', () => {
  it('două apeluri simultane nu dublează proiectele', async () => {
    const { repos } = setup()
    await Promise.all([seedIfNeeded(repos), seedIfNeeded(repos)])
    expect(await repos.projects.list()).toHaveLength(3)
  })
})

describe('setări — modificări simultane', () => {
  it('nu se pierd', async () => {
    const { createLocalRepos } = await import('../local')
    const { JarvisDB } = await import('../local/db')
    const r = createLocalRepos(new JarvisDB('settings-race'))
    await Promise.all([r.settings.update({ displayName: 'Victor' }), r.settings.update({ voiceOn: false }), r.settings.update({ addressAs: 'Vic' })])
    expect(await r.settings.get()).toMatchObject({ displayName: 'Victor', voiceOn: false, addressAs: 'Vic' })
  })
})
