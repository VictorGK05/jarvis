import type { BaseEntity, Device, Note, Project, Task, Design3D } from '../models'
import { normalize } from '../../lib/text'
import { BACKUP_COLLECTIONS, type BackupData, type CollectionName } from './backup'

/**
 * Pregătește datele locale pentru urcarea în cloud: proiectele cu același nume care există deja
 * în cloud (ex. proiectele inițiale create pe fiecare dispozitiv) nu se dublează — taskurile,
 * notițele, designurile și „continuă” ale proiectului local trec pe proiectul din cloud.
 */
export function planMigration(local: BackupData, cloud: Record<CollectionName, BaseEntity[]>): { backup: BackupData; merged: number } {
  const cloudIds = new Set((cloud.projects as Project[]).map((p) => p.id))
  const cloudByName = new Map<string, string>()
  for (const p of cloud.projects as Project[]) if (!p.deletedAt) cloudByName.set(normalize(p.name), p.id)

  const remap = new Map<string, string>()
  for (const p of local.data.projects as Project[]) {
    if (p.deletedAt || cloudIds.has(p.id)) continue
    const target = cloudByName.get(normalize(p.name))
    if (target) remap.set(p.id, target)
  }
  if (!remap.size) return { backup: local, merged: 0 }

  const pid = <T extends { projectId?: string }>(x: T): T =>
    x.projectId && remap.has(x.projectId) ? { ...x, projectId: remap.get(x.projectId) } : x
  const data = { ...local.data }
  for (const c of BACKUP_COLLECTIONS) data[c] = [...local.data[c]]
  data.projects = (local.data.projects as Project[]).filter((p) => !remap.has(p.id))
  data.tasks = (local.data.tasks as Task[]).map(pid)
  data.notes = (local.data.notes as Note[]).map(pid)
  data.designs = (local.data.designs as Design3D[]).map(pid)
  data.devices = (local.data.devices as Device[]).map((d) => {
    const ctx = d.lastContext
    if (ctx?.type !== 'project' || !ctx.id || !remap.has(ctx.id)) return d
    const id = remap.get(ctx.id)!
    return { ...d, lastContext: { ...ctx, id, path: ctx.path.replace(ctx.id, id) } }
  })
  return { backup: { ...local, data }, merged: remap.size }
}
