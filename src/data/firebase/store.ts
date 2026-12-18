/**
 * Contractul minimal cu baza din cloud. Implementări:
 *  - `firestore.ts` — Firestore real (users/{uid}/{colecție}/{id});
 *  - `memory.ts`    — Firestore simulat, pentru teste (mai multe „dispozitive”, offline, reguli).
 */
export type Row = { id: string; updatedAt: number } & Record<string, unknown>

export interface CloudChange { type: 'set' | 'delete'; id: string; data?: Row }

export interface CloudStore {
  /** ascultă colecția: primul apel = tot conținutul (ca `set`), apoi doar schimbările */
  listen(col: string, cb: (changes: CloudChange[]) => void, onError?: (e: unknown) => void): () => void
  /** scrie documentul întreg; promisiunea se rezolvă când serverul confirmă */
  set(col: string, row: Row): Promise<void>
  /** scriere în loturi (migrare / import) */
  setMany(col: string, rows: Row[]): Promise<void>
  /** ștergere definitivă (doar „șterge tot” / „înlocuiește tot”) */
  delete(col: string, id: string): Promise<void>
  /** citește colecția direct de pe server (migrare) */
  fetchAll(col: string): Promise<Row[]>
}

/** Eroarea pe care o dă regula „ultima modificare câștigă” când scrierea e mai veche decât serverul. */
export const isStaleWrite = (e: unknown) =>
  typeof e === 'object' && e !== null && (e as { code?: string }).code === 'permission-denied'
