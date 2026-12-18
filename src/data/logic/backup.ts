import type { BaseEntity, Settings } from '../models'

/** Colecțiile incluse în backup (numele tabelelor). */
export const BACKUP_COLLECTIONS = ['tasks', 'projects', 'notes', 'habits', 'habitLogs', 'focus', 'designs', 'devices'] as const
export type CollectionName = (typeof BACKUP_COLLECTIONS)[number]

export const BACKUP_FORMAT = 'jarvis-backup'
export const BACKUP_VERSION = 1

export interface BackupData {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: number
  settings: Settings
  /** toate rândurile, inclusiv cele șterse soft (contează pt. sincronizare) */
  data: Record<CollectionName, BaseEntity[]>
}

export type ImportMode = 'merge' | 'replace'

export interface ImportStats { added: number; updated: number; skipped: number }

/** Verifică un fișier de backup; întoarce mesajul de eroare (în română) sau datele. */
export function parseBackup(text: string): { ok: true; backup: BackupData } | { ok: false; error: string } {
  let j: unknown
  try { j = JSON.parse(text) } catch { return { ok: false, error: 'Fișierul nu e JSON valid.' } }
  const b = j as Partial<BackupData>
  if (!b || typeof b !== 'object' || b.format !== BACKUP_FORMAT) return { ok: false, error: 'Nu e un backup J.A.R.V.I.S.' }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) return { ok: false, error: 'Backup dintr-o versiune mai nouă a aplicației. Actualizați aplicația.' }
  if (!b.data || typeof b.data !== 'object') return { ok: false, error: 'Backupul nu conține date.' }
  const data = {} as Record<CollectionName, BaseEntity[]>
  for (const c of BACKUP_COLLECTIONS) {
    const rows = (b.data as Record<string, unknown>)[c] ?? []
    if (!Array.isArray(rows)) return { ok: false, error: `Colecția „${c}” e coruptă.` }
    for (const r of rows) {
      const e = r as Partial<BaseEntity>
      if (!e || typeof e.id !== 'string' || typeof e.updatedAt !== 'number' || typeof e.createdAt !== 'number')
        return { ok: false, error: `Un element din „${c}” e incomplet (lipsește id/createdAt/updatedAt).` }
    }
    data[c] = rows as BaseEntity[]
  }
  return { ok: true, backup: { format: BACKUP_FORMAT, version: b.version, exportedAt: b.exportedAt ?? 0, settings: b.settings as Settings, data } }
}

/**
 * Îmbinare „ultima modificare câștigă” (după updatedAt) — aceeași regulă ca la sincronizare.
 * Întoarce rândurile de scris + statistici.
 */
export function mergeRows<T extends BaseEntity>(existing: T[], incoming: T[]): { write: T[]; stats: ImportStats } {
  const byId = new Map(existing.map((e) => [e.id, e]))
  const write: T[] = []
  const stats: ImportStats = { added: 0, updated: 0, skipped: 0 }
  for (const r of incoming) {
    const cur = byId.get(r.id)
    if (!cur) { write.push(r); stats.added++ }
    else if (r.updatedAt > cur.updatedAt) { write.push(r); stats.updated++ }
    else stats.skipped++
  }
  return { write, stats }
}

/** Numărul de elemente active (neșterse) dintr-un backup, pe colecții. */
export function backupSummary(b: BackupData): Record<CollectionName, number> {
  return Object.fromEntries(BACKUP_COLLECTIONS.map((c) => [c, b.data[c].filter((r) => !r.deletedAt).length])) as Record<CollectionName, number>
}

export const backupFilename = (at: number) => {
  const d = new Date(at)
  return `jarvis-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`
}
