import type { BackupData, ImportMode, ImportStats } from './logic/backup'
import type { BaseEntity, Design3D, Device, EntityPatch, FocusSession, Habit, HabitLog, NewEntity, Note, Project, Settings, Task } from './models'

/**
 * INTERFEȚELE stratului de date. Componentele folosesc DOAR acestea (prin useRepos()).
 * Acum sunt implementate cu Dexie (local/), în Etapa 6 cu Firestore (firebase/).
 */
export interface CollectionRepo<T extends BaseEntity> {
  /** elementele neșterse */
  list(): Promise<T[]>
  get(id: string): Promise<T | undefined>
  create(input: NewEntity<T>): Promise<T>
  update(id: string, patch: EntityPatch<T>): Promise<T>
  /** ștergere soft (setează deletedAt) */
  remove(id: string): Promise<void>
  /** anulează o ștergere (pt. „anulează”) */
  restore(id: string): Promise<void>
  /** ascultă schimbările live; returnează funcția de dezabonare */
  watch(cb: (items: T[]) => void): () => void
}

export interface CompleteResult { task: Task; next?: Task }

export interface TasksRepo extends CollectionRepo<Task> {
  /** bifează; dacă e recurent, creează următoarea apariție */
  complete(id: string): Promise<CompleteResult>
  uncomplete(id: string): Promise<Task>
}

export type ProjectsRepo = CollectionRepo<Project>
export type NotesRepo = CollectionRepo<Note>

export type HabitsRepo = CollectionRepo<Habit>

export interface HabitLogsRepo extends CollectionRepo<HabitLog> {
  /** bifează obiceiul în ziua dată; `created` = false dacă era deja bifat */
  check(habitId: string, date: string): Promise<{ log: HabitLog; created: boolean }>
  /** debifează (ștergere soft a bifării din ziua dată) */
  uncheck(habitId: string, date: string): Promise<void>
}

export interface FocusRepo extends CollectionRepo<FocusSession> {
  /** sesiunea în desfășurare (dacă există) */
  active(): Promise<FocusSession | undefined>
  /** pornește o sesiune nouă (o oprește pe cea activă, dacă există) */
  start(input: { plannedMin: number; taskId?: string; label?: string }): Promise<FocusSession>
  /** încheie sesiunea; `completed` = a ajuns la capăt */
  finish(id: string, completed: boolean): Promise<FocusSession>
}

export type DesignsRepo = CollectionRepo<Design3D>
export type DevicesRepo = CollectionRepo<Device>

export interface BackupRepo {
  /** tot conținutul (inclusiv rânduri șterse soft) + setările */
  exportAll(): Promise<BackupData>
  /** merge = ultima modificare câștigă; replace = șterge tot și pune backupul */
  importAll(b: BackupData, mode: ImportMode): Promise<ImportStats>
  /** șterge definitiv toate datele locale */
  clearAll(): Promise<void>
}

export interface SettingsRepo {
  get(): Promise<Settings>
  update(patch: Partial<Omit<Settings, 'updatedAt'>>): Promise<Settings>
  watch(cb: (s: Settings) => void): () => void
}

export interface Repos {
  tasks: TasksRepo
  projects: ProjectsRepo
  notes: NotesRepo
  habits: HabitsRepo
  habitLogs: HabitLogsRepo
  focus: FocusRepo
  designs: DesignsRepo
  devices: DevicesRepo
  backup: BackupRepo
  settings: SettingsRepo
}
