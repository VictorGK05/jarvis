import { DEFAULT_SETTINGS, type BaseEntity, type Design3D, type Device, type FocusSession, type Habit, type HabitLog, type Note, type Project, type Settings, type Task } from '../models'
import { BACKUP_COLLECTIONS, BACKUP_FORMAT, BACKUP_VERSION, mergeRows, type BackupData, type CollectionName, type ImportMode, type ImportStats } from '../logic/backup'
import type { BackupRepo, Repos, SettingsRepo } from '../repos'
import { withFocusOps, withHabitLogOps, withTaskOps } from '../ops'
import { CloudCollection, type WriteErrorHandler } from './collection'
import { isStaleWrite, type CloudStore, type Row } from './store'

export const META = 'meta'
export const SETTINGS_ID = 'settings'

const settingsRow = (s: Settings): Row => ({ ...s, id: SETTINGS_ID })
const fromRow = (r: Row): Settings => { const { id: _id, ...s } = r; return { ...DEFAULT_SETTINGS, ...(s as Partial<Settings>) } }

class CloudSettings implements SettingsRepo {
  private value?: Settings
  private listeners = new Set<(s: Settings) => void>()
  private unsub?: () => void
  private resolveReady!: () => void
  readonly ready = new Promise<void>((r) => (this.resolveReady = r))

  constructor(private store: CloudStore, private now: () => number, private onWriteError: WriteErrorHandler) {}

  start(): this {
    this.unsub ??= this.store.listen(META, (changes) => {
      for (const c of changes) {
        if (c.id !== SETTINGS_ID) continue
        if (c.type === 'delete') this.value = undefined
        else if (c.data && (!this.value || c.data.updatedAt >= this.value.updatedAt)) this.value = fromRow(c.data)
      }
      this.resolveReady()
      const v = this.current()
      for (const l of this.listeners) l(v)
    }, (e) => { this.onWriteError(e); this.resolveReady() })
    return this
  }
  stop() { this.unsub?.(); this.unsub = undefined }

  private current(): Settings { return this.value ?? { ...DEFAULT_SETTINGS } }

  async get(): Promise<Settings> { await this.ready; return this.current() }

  /** sincron după `ready` → două modificări rapide nu se suprascriu */
  async update(patch: Partial<Omit<Settings, 'updatedAt'>>): Promise<Settings> {
    await this.ready
    const cur = this.current()
    const next = { ...cur, ...patch, updatedAt: Math.max(this.now(), cur.updatedAt + 1) }
    this.replace(next)
    return next
  }

  replace(next: Settings): Promise<void> {
    this.value = next
    for (const l of this.listeners) l(next)
    const p = this.store.set(META, settingsRow(next))
    p.catch((e) => { if (!isStaleWrite(e)) this.onWriteError(e) })
    return p
  }

  watch(cb: (s: Settings) => void): () => void {
    this.listeners.add(cb)
    this.start()
    this.ready.then(() => { if (this.listeners.has(cb)) cb(this.current()) })
    return () => { this.listeners.delete(cb) }
  }
}

type Cols = Record<CollectionName, CloudCollection<BaseEntity>>

class CloudBackup implements BackupRepo {
  constructor(private cols: Cols, private settings: CloudSettings, private now: () => number) {}

  async exportAll(): Promise<BackupData> {
    const data = {} as BackupData['data']
    for (const c of BACKUP_COLLECTIONS) data[c] = await this.cols[c].all()
    return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: this.now(), settings: await this.settings.get(), data }
  }

  async importAll(b: BackupData, mode: ImportMode): Promise<ImportStats> {
    const total: ImportStats = { added: 0, updated: 0, skipped: 0 }
    const writes: Promise<void>[] = []
    for (const c of BACKUP_COLLECTIONS) {
      const col = this.cols[c]
      if (mode === 'replace') await col.purge()
      const { write, stats } = mergeRows(mode === 'replace' ? [] : await col.all(), b.data[c])
      writes.push(col.putMany(write))
      total.added += stats.added; total.updated += stats.updated; total.skipped += stats.skipped
    }
    const cur = await this.settings.get()
    if (b.settings && (mode === 'replace' || (b.settings.updatedAt ?? 0) > cur.updatedAt))
      writes.push(this.settings.replace({ ...cur, ...b.settings, seeded: true, updatedAt: Math.max(b.settings.updatedAt ?? 0, cur.updatedAt + 1) }))
    // offline: datele sunt deja aplicate local; serverul le primește la reconectare
    void Promise.all(writes).catch(() => {})
    return total
  }

  async clearAll(): Promise<void> {
    await Promise.all(BACKUP_COLLECTIONS.map((c) => this.cols[c].purge()))
    const cur = await this.settings.get()
    await this.settings.replace({ ...DEFAULT_SETTINGS, seeded: true, updatedAt: Math.max(this.now(), cur.updatedAt + 1) })
  }
}

export interface CloudRepos extends Repos {
  /** primele date au sosit (din cache-ul local sau de pe server) */
  ready(): Promise<void>
  /** oprește ascultarea (deconectare) */
  dispose(): void
}

/** Repo-urile din cloud, peste orice CloudStore (Firestore real sau simulat). */
export function createCloudRepos(store: CloudStore, now: () => number = Date.now, onWriteError: WriteErrorHandler = (e) => console.error('Sync', e)): CloudRepos {
  const mk = <T extends BaseEntity>(name: CollectionName) => new CloudCollection<T>(store, name, now, onWriteError).start()
  const tasks = mk<Task>('tasks'), projects = mk<Project>('projects'), notes = mk<Note>('notes'), habits = mk<Habit>('habits')
  const habitLogs = mk<HabitLog>('habitLogs'), focus = mk<FocusSession>('focus'), designs = mk<Design3D>('designs'), devices = mk<Device>('devices')
  const cols = { tasks, projects, notes, habits, habitLogs, focus, designs, devices } as unknown as Cols
  const settings = new CloudSettings(store, now, onWriteError).start()
  return {
    tasks: withTaskOps(tasks, now),
    projects, notes, habits,
    habitLogs: withHabitLogOps(habitLogs),
    focus: withFocusOps(focus, now),
    designs, devices, settings,
    backup: new CloudBackup(cols, settings, now),
    ready: async () => { await Promise.all([...Object.values(cols).map((c) => c.ready), settings.ready]) },
    dispose: () => { for (const c of Object.values(cols)) c.stop(); settings.stop() },
  }
}
