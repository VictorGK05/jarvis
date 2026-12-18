import type { BaseEntity, EntityPatch, NewEntity } from '../models'
import type { RawCollection } from '../ops'
import { mergeRows } from '../logic/backup'
import { uuid } from '../../lib/id'
import { isStaleWrite, type CloudChange, type CloudStore, type Row } from './store'

export type WriteErrorHandler = (e: unknown) => void

/**
 * Colecție sincronizată: o oglindă în memorie alimentată de `listen` (onSnapshot).
 * Citirile sunt instant (din oglindă), scrierile se aplică local imediat și pleacă spre server
 * fără să le așteptăm — merge și offline (Firestore le trimite la reconectare).
 * Conflicte: „ultima modificare câștigă” după updatedAt (mergeRows + regula din firestore.rules).
 */
export class CloudCollection<T extends BaseEntity> implements RawCollection<T> {
  private rows = new Map<string, T>()
  private listeners = new Set<(items: T[]) => void>()
  private unsub?: () => void
  private resolveReady!: () => void
  readonly ready = new Promise<void>((r) => (this.resolveReady = r))
  private emitQueued = false

  constructor(
    private store: CloudStore,
    readonly name: string,
    protected now: () => number = Date.now,
    private onWriteError: WriteErrorHandler = (e) => console.error(e),
  ) {}

  start(): this {
    this.unsub ??= this.store.listen(this.name, (ch) => this.apply(ch), (e) => { this.onWriteError(e); this.resolveReady() })
    return this
  }

  stop() { this.unsub?.(); this.unsub = undefined }

  private apply(changes: CloudChange[]) {
    const incoming = changes.filter((c) => c.type === 'set' && c.data).map((c) => c.data as unknown as T)
    const { write } = mergeRows([...this.rows.values()], incoming)
    // același updatedAt dar alt conținut (ex. scriere respinsă) → serverul are dreptate
    for (const r of incoming) { const cur = this.rows.get(r.id); if (cur && cur.updatedAt === r.updatedAt) write.push(r) }
    for (const r of write) this.rows.set(r.id, r)
    for (const c of changes) if (c.type === 'delete') this.rows.delete(c.id)
    this.resolveReady()
    if (changes.length) this.emit()
  }

  private emit() {
    if (this.emitQueued) return
    this.emitQueued = true
    queueMicrotask(() => {
      this.emitQueued = false
      const items = this.alive()
      for (const l of this.listeners) l(items)
    })
  }

  private alive() { return [...this.rows.values()].filter((x) => !x.deletedAt) }

  /** scrie local + trimite spre server (fără a aștepta confirmarea) */
  protected put(item: T): T {
    this.rows.set(item.id, item)
    this.emit()
    this.store.set(this.name, item as unknown as Row).catch((e) => {
      if (isStaleWrite(e)) console.info(`Sync: o modificare mai nouă din alt dispozitiv a câștigat (${this.name}/${item.id}).`)
      else this.onWriteError(e)
    })
    return item
  }

  /** scrieri în lot; promisiunea așteaptă serverul */
  async putMany(items: T[]): Promise<void> {
    for (const i of items) this.rows.set(i.id, i)
    if (items.length) this.emit()
    await this.store.setMany(this.name, items as unknown as Row[])
  }

  /** ștergere definitivă (backup → „înlocuiește tot” / „șterge tot”) */
  async purge(): Promise<void> {
    const ids = [...this.rows.keys()]
    this.rows.clear()
    this.emit()
    await Promise.all(ids.map((id) => this.store.delete(this.name, id)))
  }

  async all(): Promise<T[]> { await this.ready; return [...this.rows.values()] }
  async list(): Promise<T[]> { await this.ready; return this.alive() }

  async get(id: string): Promise<T | undefined> {
    await this.ready
    const x = this.rows.get(id)
    return x && !x.deletedAt ? x : undefined
  }

  async create(input: NewEntity<T>): Promise<T> {
    await this.ready
    const t = this.now()
    return this.put({ ...input, id: uuid(), createdAt: t, updatedAt: t } as T)
  }

  async update(id: string, patch: EntityPatch<T>): Promise<T> {
    await this.ready
    const cur = this.rows.get(id)
    if (!cur) throw new Error(`Element inexistent: ${id}`)
    return this.put({ ...cur, ...patch, updatedAt: Math.max(this.now(), cur.updatedAt + 1) } as T)
  }

  async remove(id: string): Promise<void> {
    await this.ready
    const cur = this.rows.get(id)
    if (!cur) return
    const t = this.now()
    this.put({ ...cur, deletedAt: t, updatedAt: Math.max(t, cur.updatedAt + 1) })
  }

  async restore(id: string): Promise<void> {
    await this.ready
    const cur = this.rows.get(id)
    if (!cur) return
    const { deletedAt: _ignored, ...rest } = cur
    this.put({ ...rest, updatedAt: Math.max(this.now(), cur.updatedAt + 1) } as T)
  }

  watch(cb: (items: T[]) => void): () => void {
    this.listeners.add(cb)
    this.start()
    this.ready.then(() => { if (this.listeners.has(cb)) cb(this.alive()) })
    return () => { this.listeners.delete(cb) }
  }
}
