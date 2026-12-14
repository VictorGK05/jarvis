import { liveQuery } from 'dexie'
import { DEFAULT_SETTINGS, type Note, type Project, type Settings, type Task } from '../models'
import type { CompleteResult, Repos, SettingsRepo, TasksRepo } from '../repos'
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

class DexieSettings implements SettingsRepo {
  constructor(private db: JarvisDB, private now: () => number) {}
  async get(): Promise<Settings> {
    const row = await this.db.meta.get('settings')
    return { ...DEFAULT_SETTINGS, ...row?.value }
  }
  async update(patch: Partial<Omit<Settings, 'updatedAt'>>): Promise<Settings> {
    const next = { ...(await this.get()), ...patch, updatedAt: this.now() }
    await this.db.meta.put({ key: 'settings', value: next })
    return next
  }
  watch(cb: (s: Settings) => void): () => void {
    const sub = liveQuery(() => this.get()).subscribe({ next: cb, error: (e) => console.error(e) })
    return () => sub.unsubscribe()
  }
}

/** Creează repo-urile locale (Dexie). `now` poate fi înlocuit în teste. */
export function createLocalRepos(db = new JarvisDB(), now: () => number = Date.now): Repos {
  return {
    tasks: new DexieTasks(db.tasks, now),
    projects: new DexieCollection<Project>(db.projects, now),
    notes: new DexieCollection<Note>(db.notes, now),
    settings: new DexieSettings(db, now),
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
