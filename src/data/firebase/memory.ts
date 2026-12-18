import type { CloudChange, CloudStore, Row } from './store'

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/**
 * Firestore SIMULAT (pentru teste): un „server” comun + câte un client per dispozitiv.
 * Simulează: notificări live, offline (scrierile așteaptă reconectarea) și regula din
 * firestore.rules — o scriere e acceptată doar dacă updatedAt e mai mare decât pe server.
 */
export class MemoryServer {
  docs = new Map<string, Map<string, Row>>()
  clients = new Set<MemoryClient>()
  writes = 0

  col(c: string) { let m = this.docs.get(c); if (!m) this.docs.set(c, (m = new Map())); return m }

  /** aplică o scriere; întoarce false dacă regula o respinge */
  write(c: string, row: Row | { id: string; deleted: true }): boolean {
    const m = this.col(c)
    if ('deleted' in row) { m.delete(row.id); this.broadcast(c, [{ type: 'delete', id: row.id }]); return true }
    const cur = m.get(row.id)
    if (cur && !(row.updatedAt > cur.updatedAt)) return false
    const data = clone(row)
    m.set(row.id, data)
    this.writes++
    this.broadcast(c, [{ type: 'set', id: row.id, data }])
    return true
  }

  private broadcast(c: string, changes: CloudChange[]) { for (const cl of this.clients) cl.receive(c, changes) }

  client(): MemoryClient { const c = new MemoryClient(this); this.clients.add(c); return c }
}

type Pending = { col: string; row: Row | { id: string; deleted: true }; resolve: () => void; reject: (e: unknown) => void }

export class MemoryClient implements CloudStore {
  online = true
  private listeners = new Map<string, Set<(ch: CloudChange[]) => void>>()
  private queue: Pending[] = []

  constructor(private server: MemoryServer) {}

  receive(col: string, changes: CloudChange[]) {
    if (!this.online) return
    for (const l of this.listeners.get(col) ?? []) l(clone(changes))
  }

  private snapshot(col: string): CloudChange[] {
    return [...this.server.col(col).values()].map((data) => ({ type: 'set' as const, id: data.id, data: clone(data) }))
  }

  listen(col: string, cb: (ch: CloudChange[]) => void): () => void {
    let set = this.listeners.get(col)
    if (!set) this.listeners.set(col, (set = new Set()))
    set.add(cb)
    queueMicrotask(() => cb(this.online ? this.snapshot(col) : []))
    return () => set.delete(cb)
  }

  private send(p: Pending) {
    if (this.server.write(p.col, p.row)) return p.resolve()
    // respinsă: ca Firestore, clientul revine la versiunea de pe server
    const cur = this.server.col(p.col).get(p.row.id)
    if (cur) for (const l of this.listeners.get(p.col) ?? []) l([{ type: 'set', id: cur.id, data: clone(cur) }])
    p.reject({ code: 'permission-denied' })
  }

  private enqueue(col: string, row: Pending['row']) {
    return new Promise<void>((resolve, reject) => {
      const p = { col, row, resolve, reject }
      if (this.online) this.send(p); else this.queue.push(p)
    })
  }

  set(col: string, row: Row) { return this.enqueue(col, row) }
  async setMany(col: string, rows: Row[]) { await Promise.all(rows.map((r) => this.set(col, r))) }
  delete(col: string, id: string) { return this.enqueue(col, { id, deleted: true }) }

  async fetchAll(col: string): Promise<Row[]> {
    if (!this.online) throw new Error('offline')
    return [...this.server.col(col).values()].map(clone)
  }

  goOffline() { this.online = false }

  /** reconectare: trimite scrierile în așteptare, apoi primește starea serverului */
  goOnline() {
    this.online = true
    for (const p of this.queue.splice(0)) this.send(p)
    for (const [col, ls] of this.listeners) { const snap = this.snapshot(col); for (const l of ls) l(snap) }
  }
}
