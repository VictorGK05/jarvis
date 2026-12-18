import { liveQuery } from 'dexie'
import { DEFAULT_SETTINGS, type BaseEntity, type Design3D, type Device, type FocusSession, type Habit, type HabitLog, type Note, type Project, type Settings, type Task } from '../models'
import { BACKUP_COLLECTIONS, BACKUP_FORMAT, BACKUP_VERSION, mergeRows, type BackupData, type ImportMode, type ImportStats } from '../logic/backup'
import type { BackupRepo, CompleteResult, FocusRepo, HabitLogsRepo, Repos, SettingsRepo, TasksRepo } from '../repos'
import { nextOccurrence } from '../logic/tasks'
import { DexieCollection } from './collection'
import { JarvisDB } from './db'

class DexieTasks extends DexieCollection<Task> implements TasksRepo {
  async complete(id: string): Promise<CompleteResult> {
    const cur = await this.get(id)
    if (!cur) throw new Error(`Task inexistent: ${id}`)
    const task = await this.update(id, { done: true, doneAt: this.now() })
    let next: Task | undefined
    if (cur.recurrence && cur.dueAt !== undefined) {
      const { id: _id, createdAt: _c, updatedAt: _u, deletedAt: _d, doneAt: _da, ...rest } = cur
      next = await this.create({
        ...rest,
        done: false,
        dueAt: nextOccurrence(cur.dueAt, cur.recurrence, this.now()),
        subtasks: cur.subtasks.map((s) => ({ ...s, done: false })),
      })
    }
    return { task, next }
  }

  async uncomplete(id: string): Promise<Task> {
    return this.update(id, { done: false, doneAt: undefined })
  }
}

class DexieHabitLogs extends DexieCollection<HabitLog> implements HabitLogsRepo {
  private async find(habitId: string, date: string) {
    return (await this.table.where('habitId').equals(habitId).toArray()).filter((l) => l.date === date)
  }
  async check(habitId: string, date: string) {
    const rows = await this.find(habitId, date)
    const alive = rows.find((l) => !l.deletedAt)
    if (alive) return { log: alive, created: false }
    const dead = rows[0]
    if (dead) { await this.restore(dead.id); return { log: (await this.get(dead.id))!, created: true } }
    return { log: await this.create({ habitId, date }), created: true }
  }
  async uncheck(habitId: string, date: string) {
    for (const l of await this.find(habitId, date)) if (!l.deletedAt) await this.remove(l.id)
  }
}

class DexieFocus extends DexieCollection<FocusSession> implements FocusRepo {
  async active() {
    return (await this.list()).filter((s) => s.endedAt === undefined).sort((a, b) => b.startedAt - a.startedAt)[0]
  }
  async start(input: { plannedMin: number; taskId?: string; label?: string }) {
    const cur = await this.active()
    if (cur) await this.finish(cur.id, false)
    return this.create({
      taskId: input.taskId, label: input.label || 'Focus', startedAt: this.now(), plannedMin: input.plannedMin, durationMin: 0, completed: false,
    })
  }
  async finish(id: string, completed: boolean) {
    const cur = await this.get(id)
    if (!cur) throw new Error(`Sesiune inexistentă: ${id}`)
    const end = completed ? cur.startedAt + cur.plannedMin * 60000 : Math.min(this.now(), cur.startedAt + cur.plannedMin * 60000)
    const durationMin = Math.max(0, Math.round((end - cur.startedAt) / 60000))
    return this.update(id, { endedAt: end, durationMin, completed })
  }
}

class DexieSettings implements SettingsRepo {
  constructor(private db: JarvisDB, private now: () => number) {}
  async get(): Promise<Settings> {
    const row = await this.db.meta.get('settings')
    return { ...DEFAULT_SETTINGS, ...row?.value }
  }
  async update(patch: Partial<Omit<Settings, 'updatedAt'>>): Promise<Settings> {
    // tranzacție: două modificări rapide (ex. nume + comutator) nu se suprascriu una pe alta
    return this.db.transaction('rw', this.db.meta, async () => {
      const next = { ...(await this.get()), ...patch, updatedAt: this.now() }
      await this.db.meta.put({ key: 'settings', value: next })
      return next
    })
  }
  watch(cb: (s: Settings) => void): () => void {
    const sub = liveQuery(() => this.get()).subscribe({ next: cb, error: (e) => console.error(e) })
    return () => sub.unsubscribe()
  }
}

class DexieBackup implements BackupRepo {
  constructor(private db: JarvisDB, private settings: SettingsRepo, private now: () => number) {}
  private table(c: (typeof BACKUP_COLLECTIONS)[number]) { return this.db.table<BaseEntity, string>(c) }

  async exportAll(): Promise<BackupData> {
    const data = {} as BackupData['data']
    for (const c of BACKUP_COLLECTIONS) data[c] = await this.table(c).toArray()
    return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: this.now(), settings: await this.settings.get(), data }
  }

  async importAll(b: BackupData, mode: ImportMode): Promise<ImportStats> {
    const total: ImportStats = { added: 0, updated: 0, skipped: 0 }
    const tables = [...BACKUP_COLLECTIONS.map((c) => this.table(c)), this.db.meta]
    await this.db.transaction('rw', tables, async () => {
      for (const c of BACKUP_COLLECTIONS) {
        const t = this.table(c)
        if (mode === 'replace') await t.clear()
        const { write, stats } = mergeRows(mode === 'replace' ? [] : await t.toArray(), b.data[c])
        await t.bulkPut(write)
        total.added += stats.added; total.updated += stats.updated; total.skipped += stats.skipped
      }
      const cur = await this.settings.get()
      if (b.settings && (mode === 'replace' || (b.settings.updatedAt ?? 0) > cur.updatedAt))
        await this.db.meta.put({ key: 'settings', value: { ...cur, ...b.settings, seeded: true } })
    })
    return total
  }

  async clearAll(): Promise<void> {
    await this.db.transaction('rw', [...BACKUP_COLLECTIONS.map((c) => this.table(c)), this.db.meta], async () => {
      for (const c of BACKUP_COLLECTIONS) await this.table(c).clear()
      // păstrăm „seeded” ca proiectele inițiale să nu reapară
      await this.db.meta.put({ key: 'settings', value: { ...DEFAULT_SETTINGS, seeded: true, updatedAt: this.now() } })
    })
  }
}

/** Creează repo-urile locale (Dexie). `now` poate fi înlocuit în teste. */
export function createLocalRepos(db = new JarvisDB(), now: () => number = Date.now): Repos {
  const settings = new DexieSettings(db, now)
  return {
    tasks: new DexieTasks(db.tasks, now),
    projects: new DexieCollection<Project>(db.projects, now),
    notes: new DexieCollection<Note>(db.notes, now),
    habits: new DexieCollection<Habit>(db.habits, now),
    habitLogs: new DexieHabitLogs(db.habitLogs, now),
    focus: new DexieFocus(db.focus, now),
    designs: new DexieCollection<Design3D>(db.designs, now),
    devices: new DexieCollection<Device>(db.devices, now),
    settings,
    backup: new DexieBackup(db, settings, now),
  }
}

/**
 * Deschide IndexedDB. Dacă browserul îl blochează (mod privat, cadru restricționat),
 * folosim o bază în memorie — aplicația merge, dar datele nu se păstrează după închidere.
 */
export async function openLocalDB(): Promise<JarvisDB> {
  try {
    const db = new JarvisDB()
    await db.open()
    return db
  } catch {
    console.info('IndexedDB indisponibil — date doar în memorie pentru această sesiune.')
    const { indexedDB, IDBKeyRange } = await import('fake-indexeddb')
    const db = new JarvisDB('jarvis', { indexedDB, IDBKeyRange })
    await db.open()
    return db
  }
}
