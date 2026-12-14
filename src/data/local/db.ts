import Dexie, { type DexieOptions, type Table } from 'dexie'
import type { Note, Project, Settings, Task } from '../models'

/** Baza de date locală (IndexedDB). Schimbările de schemă = versiune nouă aici. */
export class JarvisDB extends Dexie {
  tasks!: Table<Task, string>
  projects!: Table<Project, string>
  notes!: Table<Note, string>
  meta!: Table<{ key: string; value: Settings }, string>

  constructor(name = 'jarvis', options?: DexieOptions) {
    super(name, options)
    this.version(1).stores({
      tasks: 'id, updatedAt, projectId, dueAt, done',
      projects: 'id, updatedAt',
      notes: 'id, updatedAt, projectId, pinned',
      meta: 'key',
    })
  }
}
