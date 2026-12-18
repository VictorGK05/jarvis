/**
 * Modelul de date JARVIS.
 * Toate entitățile au id (UUID), createdAt, updatedAt (ms) și deletedAt opțional
 * (ștergere „soft” — esențial ca sincronizarea Firebase să nu „învie” elemente șterse).
 */
export interface BaseEntity {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

/** Câmpurile pe care le dai la creare (restul le completează repo-ul). */
export type NewEntity<T extends BaseEntity> = Omit<T, keyof BaseEntity>
/** Câmpurile modificabile. */
export type EntityPatch<T extends BaseEntity> = Partial<NewEntity<T>>

export type ProjectStatus = 'activ' | 'pauza' | 'gata' | 'arhivat'

export interface Project extends BaseEntity {
  name: string
  color: string
  status: ProjectStatus
  description: string
  /** ultima dată când ai lucrat la proiect (pt. briefing / „continuă”) */
  lastOpenedAt?: number
}

export type Priority = 1 | 2 | 3 // 1 = mare, 2 = medie, 3 = mică

export interface Subtask { id: string; title: string; done: boolean }

export type Recurrence =
  | { kind: 'zilnic' }
  | { kind: 'saptamanal'; days: number[] } // 0 = duminică … 6 = sâmbătă

export interface Task extends BaseEntity {
  title: string
  notes: string
  priority: Priority
  /** termen (ms); dacă hasTime e false contează doar ziua */
  dueAt?: number
  hasTime: boolean
  projectId?: string
  subtasks: Subtask[]
  recurrence?: Recurrence
  done: boolean
  doneAt?: number
}

export interface Note extends BaseEntity {
  title: string
  body: string // markdown simplu
  tags: string[]
  pinned: boolean
  projectId?: string
}

export interface Habit extends BaseEntity {
  name: string
  /** emoji */
  icon: string
  color: string
  /** zilele săptămânii în care se face (0 = duminică … 6 = sâmbătă) */
  targetDays: number[]
  archived: boolean
}

/** O bifare a unui obicei într-o zi. */
export interface HabitLog extends BaseEntity {
  habitId: string
  /** YYYY-MM-DD (ora locală) */
  date: string
}

/** O sesiune de focus (pomodoro). Sesiunea activă = fără endedAt. */
export interface FocusSession extends BaseEntity {
  taskId?: string
  /** eticheta afișată (titlul taskului sau „Focus”) */
  label: string
  startedAt: number
  plannedMin: number
  /** minutele efectiv lucrate (la final) */
  durationMin: number
  endedAt?: number
  /** a ajuns la capăt (nu a fost oprită mai devreme) */
  completed: boolean
}

export interface DesignVersion {
  at: number; params: Record<string, number>; material: string; infill: number
  /** doar când modificarea a schimbat forma (model liber / șablon) */
  templateId?: string; spec?: import('../design/free').FreeSpec
}

/** Un design 3D parametric (șablon + parametri). */
export interface Design3D extends BaseEntity {
  name: string
  templateId: string
  params: Record<string, number>
  /** PLA / PETG / ABS / ASA / TPU */
  material: string
  /** umplutură % */
  infill: number
  projectId?: string
  /** ultima deschidere (designul „curent” pt. comenzi) */
  openedAt?: number
  /** istoric (cele mai vechi primele), pt. „anulează” și revenire */
  versions: DesignVersion[]
  /** model liber (generat de AI): piese + parametri; templateId = 'liber' */
  spec?: import('../design/free').FreeSpec
}

export type DeviceKind = 'telefon' | 'pc' | 'tableta'

/** Unde a rămas Vic pe un dispozitiv (pt. „continuă de unde ai rămas”). */
export interface DeviceContext {
  type: 'note' | 'project' | 'design' | 'module'
  id?: string
  label: string
  path: string
}

export interface Device extends BaseEntity {
  name: string
  kind: DeviceKind
  /** ex. „Android · Chrome” */
  platform: string
  lastSeenAt: number
  /** id-ul modulului (din registry) */
  lastModule?: string
  lastContext?: DeviceContext
}

export interface Settings {
  displayName: string
  addressAs: 'domnule' | 'Vic'
  voiceOn: boolean
  voiceRate: number
  soundsOn: boolean
  briefingHour: number
  lastBriefingDate?: string
  /** ultimul backup exportat (ms) */
  lastBackupAt?: number
  /** prețul filamentului (lei/kg) pe material; lipsă = valoarea implicită */
  filamentPrices?: Record<string, number>
  /** proiectele inițiale au fost create */
  seeded: boolean
  updatedAt: number
}

export const DEFAULT_SETTINGS: Settings = {
  displayName: 'Vic',
  addressAs: 'domnule',
  voiceOn: true,
  voiceRate: 1,
  soundsOn: true,
  briefingHour: 7,
  seeded: false,
  updatedAt: 0,
}
