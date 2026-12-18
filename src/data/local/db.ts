import Dexie, { type DexieOptions, type Table } from 'dexie'
import type { Design3D, Device, FocusSession, Habit, HabitLog, Note, Project, Settings, Task } from '../models'

/** Baza de date locală (IndexedDB). Schimbările de schemă = versiune nouă aici. */
export class JarvisDB extends Dexie {
  tasks!: Table<Task, string>
  projects!: Table<Project, string>
  notes!: Table<Note, string>
  habits!: Table<Habit, string>
  habitLogs!: Table<HabitLog, string>
  focus!: Table<FocusSession, string>
  designs!: Table<Design3D, string>
  devices!: Table<Device, string>
  meta!: Table<{ key: string; value: Settings }, string>

  constructor(name = 'jarvis', options?: DexieOptions) {
    super(name, options)
    this.version(1).stores({
      tasks: 'id, updatedAt, projectId, dueAt, done',
      projects: 'id, updatedAt',
      notes: 'id, updatedAt, projectId, pinned',
      meta: 'key',
    })
    this.version(2).stores({
      habits: 'id, updatedAt',
      habitLogs: 'id, updatedAt, habitId, date',
    })
    this.version(3).stores({ focus: 'id, updatedAt, startedAt, taskId' })
    this.version(4).stores({ designs: 'id, updatedAt, projectId' })
    this.version(5).stores({ devices: 'id, updatedAt, lastSeenAt' })
  }
}
