import type { Repos } from './repos'
import type { FirebaseWebConfig } from './firebase/config'
import type { CloudUser, FirebaseSdk } from './firebase/sdk'
import { authErrorText } from './firebase/errors'
import { createCloudRepos, type CloudRepos } from './firebase'
import { migrateLocalToCloud, type MigrationResult } from './firebase/migrate'

export type CloudStatus = 'off' | 'loading' | 'signedOut' | 'signingIn' | 'migrating' | 'on'

export interface CloudState {
  status: CloudStatus
  user?: CloudUser
  error?: string
  /** rezultatul ultimei migrări local → cloud */
  migration?: MigrationResult
  /** repo-urile active: cloud dacă e conectat, altfel locale */
  repos: Repos
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const HINT = 'jarvis.cloud.uid'
const migratedKey = (uid: string) => `jarvis.cloud.migrated.${uid}`

/**
 * Comută între datele locale (Dexie) și cloud (Firestore) după starea contului Google.
 * La prima conectare pe un dispozitiv, datele locale se urcă în cloud (migrare idempotentă).
 */
export class CloudManager {
  private state: CloudState
  private listeners = new Set<(s: CloudState) => void>()
  private sdk?: FirebaseSdk
  private cloud?: CloudRepos
  private unsubUser?: () => void

  constructor(
    private local: Repos,
    private loadSdk: (() => Promise<FirebaseSdk>) | null,
    private kv: KV,
    private now: () => number = Date.now,
  ) {
    this.state = { status: loadSdk ? 'loading' : 'off', repos: local }
  }

  /** a fost conectat data trecută → merită așteptată autentificarea înainte de afișare */
  get expectsUser() { return !!this.loadSdk && !!this.kv.getItem(HINT) }

  get(): CloudState { return this.state }

  subscribe(cb: (s: CloudState) => void): () => void { this.listeners.add(cb); return () => { this.listeners.delete(cb) } }

  private set(patch: Partial<CloudState>) {
    this.state = { ...this.state, ...patch }
    for (const l of this.listeners) l(this.state)
  }

  async start(): Promise<void> {
    if (!this.loadSdk || this.sdk) return
    try {
      this.sdk = await this.loadSdk()
    } catch (e) {
      console.error(e)
      this.set({ status: 'signedOut', error: 'Nu am putut încărca modulul de sincronizare (fără internet?).' })
      return
    }
    this.unsubUser = this.sdk.onUser((u) => void this.onUser(u))
  }

  private async onUser(u: CloudUser | null) {
    if (!u) {
      this.cloud?.dispose(); this.cloud = undefined
      this.kv.removeItem(HINT)
      this.set({ status: 'signedOut', user: undefined, repos: this.local })
      return
    }
    if (this.cloud && this.state.user?.uid === u.uid) return
    const store = this.sdk!.store(u.uid)
    let migration = this.state.migration, error: string | undefined
    if (!this.kv.getItem(migratedKey(u.uid))) {
      this.set({ status: 'migrating', user: u, error: undefined })
      try {
        migration = await migrateLocalToCloud(await this.local.backup.exportAll(), store, this.now)
        this.kv.setItem(migratedKey(u.uid), String(this.now()))
      } catch (e) {
        console.error('Migrare eșuată', e)
        error = 'Datele locale nu au putut fi urcate acum (fără internet?). Reîncerc la următoarea pornire.'
      }
    }
    this.cloud?.dispose()
    this.cloud = createCloudRepos(store, this.now)
    this.kv.setItem(HINT, u.uid)
    // primele date vin din cache-ul local Firestore sau de pe server; nu așteptăm la nesfârșit
    await Promise.race([this.cloud.ready(), new Promise((r) => setTimeout(r, 8000))])
    this.set({ status: 'on', user: u, repos: this.cloud, migration, error })
  }

  async signIn(): Promise<void> {
    if (!this.sdk) await this.start()
    if (!this.sdk) return
    const prev = this.state.status
    this.set({ status: 'signingIn', error: undefined })
    try {
      const ok = await this.sdk.signIn()
      // la succes, onUser preia (migrare → on)
      if (!ok && this.state.status === 'signingIn') this.set({ status: prev })
    } catch (e) {
      this.set({ status: 'signedOut', error: authErrorText(e) })
    }
  }

  async signOut(): Promise<void> { await this.sdk?.signOut() }

  /** reurcă datele locale (ex. după ce migrarea a eșuat offline) */
  async resync(): Promise<void> {
    const u = this.state.user
    if (!u) return
    this.kv.removeItem(migratedKey(u.uid))
    this.cloud?.dispose(); this.cloud = undefined
    await this.onUser(u)
  }

  dispose() { this.unsubUser?.(); this.cloud?.dispose() }
}

export function loaderFor(cfg: FirebaseWebConfig | null): (() => Promise<FirebaseSdk>) | null {
  return cfg ? () => import('./firebase/sdk').then((m) => m.connectFirebase(cfg)) : null
}
