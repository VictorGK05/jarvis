import type { BaseEntity } from '../models'
import { BACKUP_COLLECTIONS, mergeRows, type BackupData, type CollectionName, type ImportStats } from '../logic/backup'
import { planMigration } from '../logic/migrate'
import { META, SETTINGS_ID } from './index'
import type { CloudStore, Row } from './store'

export interface MigrationResult extends ImportStats { mergedProjects: number }

/**
 * Urcă datele locale (Dexie) în cloud: „ultima modificare câștigă” (mergeRows), proiectele
 * cu același nume se unesc. Idempotentă — se poate rula de oricâte ori. Necesită internet.
 */
export async function migrateLocalToCloud(local: BackupData, store: CloudStore, now: () => number = Date.now): Promise<MigrationResult> {
  const cloud = {} as Record<CollectionName, BaseEntity[]>
  await Promise.all(BACKUP_COLLECTIONS.map(async (c) => { cloud[c] = (await store.fetchAll(c)) as unknown as BaseEntity[] }))
  const { backup, merged } = planMigration(local, cloud)

  const res: MigrationResult = { added: 0, updated: 0, skipped: 0, mergedProjects: merged }
  await Promise.all(BACKUP_COLLECTIONS.map(async (c) => {
    const { write, stats } = mergeRows(cloud[c], backup.data[c])
    res.added += stats.added; res.updated += stats.updated; res.skipped += stats.skipped
    if (write.length) await store.setMany(c, write as unknown as Row[])
  }))

  // setări: cele mai noi câștigă; „seeded” rămâne true ca proiectele inițiale să nu se recreeze în cloud
  const remote = (await store.fetchAll(META)).find((r) => r.id === SETTINGS_ID)
  const localS = backup.settings
  if (!remote || (localS && localS.updatedAt > remote.updatedAt))
    await store.set(META, { ...remote, ...localS, seeded: true, id: SETTINGS_ID, updatedAt: Math.max(localS?.updatedAt ?? 0, (remote?.updatedAt ?? 0) + 1, 1) })
  else if (!remote.seeded)
    await store.set(META, { ...remote, seeded: true, updatedAt: Math.max(now(), remote.updatedAt + 1) })
  return res
}
