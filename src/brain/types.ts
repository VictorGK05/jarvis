import type { Priority } from '../data/models'

/** Rezultatul parserului: ce vrea Vic să facă. */
export type Command =
  | { intent: 'task.add'; title: string; dueAt?: number; hasTime: boolean; priority?: Priority; project?: string }
  | { intent: 'task.complete'; query: string }
  | { intent: 'task.delete'; query: string }
  | { intent: 'task.list'; range: 'azi' | 'maine' | 'saptamana' | 'toate'; day?: number }
  | { intent: 'note.add'; text: string; project?: string }
  | { intent: 'project.create'; name: string }
  | { intent: 'project.addTask'; project: string; title: string; dueAt?: number; hasTime: boolean }
  | { intent: 'project.status'; project: string }
  | { intent: 'weather'; day: number; topic: 'general' | 'ploaie' | 'zapada' | 'temperatura' }
  | { intent: 'habit.check'; query: string }
  | { intent: 'focus.start'; minutes: number; task?: string }
  | { intent: 'focus.stop' }
  | { intent: 'briefing' }
  | { intent: 'nav.open'; module: ModuleTarget }
  | { intent: 'design.new'; query: string }
  | { intent: 'design.modify'; changes: DesignChange[]; unsupported?: string }
  | { intent: 'design.material'; material: string }
  | { intent: 'design.info'; topic: 'masa' | 'cost' | 'timp' | 'dimensiuni' | 'filament' | 'material' | 'general' }
  | { intent: 'design.export' }
  | { intent: 'search'; query: string }
  | { intent: 'resume' }
  | { intent: 'backup' }
  | { intent: 'undo' }
  | { intent: 'help' }
  | { intent: 'smalltalk'; kind: 'salut' | 'multumesc' | 'cine' | 'ce_faci' | 'gluma' | 'ora' | 'data' }
  | { intent: 'unknown'; suggestions: string[] }

export type ModuleTarget = 'home' | 'tasks' | 'notes' | 'projects' | 'habits' | 'focus' | 'weather' | 'design' | 'search' | 'devices' | 'settings'

export interface ParseContext {
  now: number
  /** numele proiectelor existente (ajută la separarea „proiect” / „titlu”) */
  projects?: string[]
}

/** O modificare cerută pe designul curent. `dim` = cuvântul folosit (normalizat), ex. „inaltime”. */
export type DesignChange =
  | { kind: 'set'; dim: string; value: number }
  | { kind: 'delta'; dim: string; value: number }
  /** procent: +20 = cu 20% mai mult */
  | { kind: 'pct'; dim: string; value: number }
  | { kind: 'toggle'; dim: string; on: boolean }
  | { kind: 'scale'; factor: number }
  | { kind: 'infill'; value: number }
