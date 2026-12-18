import { describe, expect, it } from 'vitest'
import { MemoryServer } from '../firebase/memory'
import { createCloudRepos } from '../firebase'
import { migrateLocalToCloud } from '../firebase/migrate'
import { JarvisDB } from '../local/db'
import { createLocalRepos } from '../local'
import { seedIfNeeded } from '../seed'
import type { Task } from '../models'

const flush = () => new Promise((r) => setTimeout(r, 0))
const T0 = new Date(2026, 11, 14, 10, 0).getTime()

function device(server: MemoryServer, start = T0) {
  let clock = start
  const store = server.client()
  const repos = createCloudRepos(store, () => clock, (e) => { throw e })
  return { repos, store, tick: (ms: number) => (clock += ms), setClock: (t: number) => (clock = t) }
}

const task = (over: Partial<Task> = {}) => ({
  title: 'Cumpără filament', notes: '', priority: 2 as const, hasTime: false, subtasks: [], done: false, ...over,
})

describe('adaptor cloud (Firestore simulat)', () => {
  it('respectă contractul: creare, citire, update, ștergere soft, restaurare', async () => {
    const { repos, tick } = device(new MemoryServer())
    const t = await repos.tasks.create(task())
    expect(t.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(await repos.tasks.get(t.id)).toEqual(t)
    tick(1000)
    const u = await repos.tasks.update(t.id, { title: 'Filament PETG' })
    expect(u.updatedAt).toBeGreaterThan(t.updatedAt)
    await repos.tasks.remove(t.id)
    expect(await repos.tasks.get(t.id)).toBeUndefined()
    expect(await repos.tasks.list()).toHaveLength(0)
    expect((await repos.backup.exportAll()).data.tasks[0]?.deletedAt).toBeDefined()
    await repos.tasks.restore(t.id)
    expect((await repos.tasks.get(t.id))?.title).toBe('Filament PETG')
  })

  it('câmpurile scoase (undefined) dispar și pe server', async () => {
    const server = new MemoryServer()
    const { repos, tick } = device(server)
    const t = await repos.tasks.create(task())
    tick(10); await repos.tasks.complete(t.id)
    tick(10); await repos.tasks.uncomplete(t.id)
    await flush()
    expect(server.col('tasks').get(t.id)).not.toHaveProperty('doneAt')
  })

  it('logica specifică merge la fel: recurență, obiceiuri, focus', async () => {
    const { repos, tick } = device(new MemoryServer())
    const t = await repos.tasks.create(task({ dueAt: T0, recurrence: { kind: 'zilnic' } }))
    const { next } = await repos.tasks.complete(t.id)
    expect(next?.dueAt).toBe(T0 + 86400000)
    const h = await repos.habits.create({ name: 'Sport', icon: '🏋️', color: '#fff', targetDays: [1], archived: false })
    expect((await repos.habitLogs.check(h.id, '2026-12-14')).created).toBe(true)
    expect((await repos.habitLogs.check(h.id, '2026-12-14')).created).toBe(false)
    await repos.habitLogs.uncheck(h.id, '2026-12-14')
    expect(await repos.habitLogs.list()).toHaveLength(0)
    expect((await repos.habitLogs.check(h.id, '2026-12-14')).created).toBe(true)
    const s = await repos.focus.start({ plannedMin: 25 })
    tick(10 * 60000)
    expect((await repos.focus.finish(s.id, false)).durationMin).toBe(10)
  })

  it('setări: implicite, actualizări rapide fără pierderi, sincronizate', async () => {
    const server = new MemoryServer()
    const a = device(server), b = device(server)
    expect((await a.repos.settings.get()).displayName).toBe('Vic')
    await Promise.all([a.repos.settings.update({ displayName: 'Victor' }), a.repos.settings.update({ voiceOn: false })])
    await flush()
    const s = await b.repos.settings.get()
    expect(s.displayName).toBe('Victor')
    expect(s.voiceOn).toBe(false)
  })

  it('sync live: ce se scrie pe telefon apare pe PC (watch)', async () => {
    const server = new MemoryServer()
    const phone = device(server), pc = device(server)
    const seen: string[][] = []
    pc.repos.notes.watch((ns) => seen.push(ns.map((n) => n.title)))
    await flush()
    await phone.repos.notes.create({ title: 'Idee Kuma', body: '', tags: [], pinned: false })
    await flush(); await flush()
    expect(seen.at(-1)).toEqual(['Idee Kuma'])
  })

  it('offline: modificările se păstrează local și pleacă la reconectare', async () => {
    const server = new MemoryServer()
    const phone = device(server), pc = device(server)
    phone.store.goOffline()
    const t = await phone.repos.tasks.create(task({ title: 'Din metrou' }))
    expect(await phone.repos.tasks.get(t.id)).toBeDefined()
    await flush()
    expect(await pc.repos.tasks.get(t.id)).toBeUndefined()
    phone.store.goOnline()
    await flush()
    expect((await pc.repos.tasks.get(t.id))?.title).toBe('Din metrou')
  })

  it('conflict: ultima modificare câștigă (updatedAt), chiar dacă ajunge prima pe server', async () => {
    const server = new MemoryServer()
    const phone = device(server), pc = device(server)
    const t = await phone.repos.tasks.create(task({ title: 'Original' }))
    await flush()
    phone.store.goOffline(); pc.store.goOffline()
    phone.setClock(T0 + 1000); await phone.repos.tasks.update(t.id, { title: 'De pe telefon (mai veche)' })
    pc.setClock(T0 + 5000); await pc.repos.tasks.update(t.id, { title: 'De pe PC (mai nouă)' })
    pc.store.goOnline(); await flush()
    phone.store.goOnline(); await flush()
    expect((await phone.repos.tasks.get(t.id))?.title).toBe('De pe PC (mai nouă)')
    expect((await pc.repos.tasks.get(t.id))?.title).toBe('De pe PC (mai nouă)')
    expect(server.col('tasks').get(t.id)?.title).toBe('De pe PC (mai nouă)')
  })

  it('ștergerea soft se propagă și nu e „înviată” de o copie mai veche', async () => {
    const server = new MemoryServer()
    const phone = device(server), pc = device(server)
    const p = await phone.repos.projects.create({ name: 'Test', color: '#fff', status: 'activ', description: '' })
    await flush()
    pc.store.goOffline()
    pc.setClock(T0 + 1000); await pc.repos.projects.update(p.id, { description: 'veche' })
    phone.setClock(T0 + 9000); await phone.repos.projects.remove(p.id)
    pc.store.goOnline(); await flush()
    expect(await pc.repos.projects.get(p.id)).toBeUndefined()
    expect(server.col('projects').get(p.id)?.deletedAt).toBeDefined()
  })

  it('backup în cloud: export, import (îmbinare), șterge tot', async () => {
    const server = new MemoryServer()
    const a = device(server)
    await a.repos.tasks.create(task())
    const b = await a.repos.backup.exportAll()
    await a.repos.backup.clearAll()
    await flush()
    expect(await a.repos.tasks.list()).toHaveLength(0)
    expect(server.col('tasks').size).toBe(0)
    expect((await a.repos.settings.get()).seeded).toBe(true)
    expect((await a.repos.backup.importAll(b, 'merge')).added).toBe(1)
    await flush()
    expect(server.col('tasks').size).toBe(1)
  })
})

describe('migrare local → cloud', () => {
  let n = 0
  async function localDevice(clock = T0) {
    const repos = createLocalRepos(new JarvisDB(`mig-${n++}`), () => clock)
    await seedIfNeeded(repos)
    return repos
  }

  it('urcă tot, nu dublează proiectele inițiale, mută taskurile pe proiectul existent', async () => {
    const server = new MemoryServer()
    const phone = await localDevice(T0)
    const kumaPhone = (await phone.projects.list()).find((p) => p.name === 'Kuma')!
    await phone.tasks.create(task({ title: 'Comandă Kuma', projectId: kumaPhone.id }))
    await phone.settings.update({ displayName: 'Victor' })
    const r1 = await migrateLocalToCloud(await phone.backup.exportAll(), server.client())
    expect(r1.added).toBeGreaterThanOrEqual(4)

    const pc = await localDevice(T0 - 5000) // PC configurat mai devreme → setările telefonului sunt mai noi
    const kumaPc = (await pc.projects.list()).find((p) => p.name === 'Kuma')!
    await pc.notes.create({ title: 'Notiță PC', body: '', tags: [], pinned: false, projectId: kumaPc.id })
    const r2 = await migrateLocalToCloud(await pc.backup.exportAll(), server.client())
    expect(r2.mergedProjects).toBe(3)

    const cloud = createCloudRepos(server.client())
    const projects = await cloud.projects.list()
    expect(projects.map((p) => p.name).sort()).toEqual(['Kuma', 'Printuri 3D', 'Shrink Ray For Animals (Roblox)'])
    expect((await cloud.notes.list())[0]?.projectId).toBe(kumaPhone.id)
    expect((await cloud.tasks.list())[0]?.projectId).toBe(kumaPhone.id)
    const s = await cloud.settings.get()
    expect(s.seeded).toBe(true)
    expect(s.displayName).toBe('Victor')
  })

  it('e idempotentă (a doua rulare nu scrie nimic)', async () => {
    const server = new MemoryServer()
    const local = await localDevice()
    await migrateLocalToCloud(await local.backup.exportAll(), server.client())
    const w = server.writes
    const r = await migrateLocalToCloud(await local.backup.exportAll(), server.client())
    expect(r.added + r.updated).toBe(0)
    expect(server.writes).toBe(w)
  })
})
