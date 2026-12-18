import type { BaseEntity, EntityPatch, Habit, HabitLog, NewEntity, Note, Project, Settings, Task } from './models'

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
  settings: SettingsRepo
}
