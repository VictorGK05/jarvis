import { liveQuery, type Table } from 'dexie'
import type { BaseEntity, EntityPatch, NewEntity } from '../models'
import type { RawCollection } from '../ops'
import { uuid } from '../../lib/id'

/** Implementare generică Dexie pentru orice colecție (taskuri, notițe, proiecte…). */
export class DexieCollection<T extends BaseEntity> implements RawCollection<T> {
  constructor(protected table: Table<T, string>, protected now: () => number = Date.now) {}

  async all(): Promise<T[]> {
    return this.table.toArray()
  }

  async list(): Promise<T[]> {
    return (await this.table.toArray()).filter((x) => !x.deletedAt)
  }

  async get(id: string): Promise<T | undefined> {
    const x = await this.table.get(id)
    return x && !x.deletedAt ? x : undefined
  }

  async create(input: NewEntity<T>): Promise<T> {
    const t = this.now()
    const item = { ...input, id: uuid(), createdAt: t, updatedAt: t } as T
    await this.table.add(item)
    return item
  }

  async update(id: string, patch: EntityPatch<T>): Promise<T> {
    const cur = await this.table.get(id)
    if (!cur) throw new Error(`Element inexistent: ${id}`)
    const next = { ...cur, ...patch, updatedAt: Math.max(this.now(), cur.updatedAt + 1) } as T
    await this.table.put(next)
    return next
  }

  async remove(id: string): Promise<void> {
    const cur = await this.table.get(id)
    if (!cur) return
    const t = this.now()
    await this.table.put({ ...cur, deletedAt: t, updatedAt: Math.max(t, cur.updatedAt + 1) })
  }

  async restore(id: string): Promise<void> {
    const cur = await this.table.get(id)
    if (!cur) return
    const { deletedAt: _ignored, ...rest } = cur
    await this.table.put({ ...rest, updatedAt: Math.max(this.now(), cur.updatedAt + 1) } as T)
  }

  watch(cb: (items: T[]) => void): () => void {
    const sub = liveQuery(() => this.list()).subscribe({ next: cb, error: (e) => console.error(e) })
    return () => sub.unsubscribe()
  }
}
