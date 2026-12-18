import { describe, expect, it } from 'vitest'
import { CloudManager, type KV } from '../cloud'
import { readFirebaseConfig } from '../firebase/config'
import { MemoryServer } from '../firebase/memory'
import type { CloudUser, FirebaseSdk } from '../firebase/sdk'
import { JarvisDB } from '../local/db'
import { createLocalRepos } from '../local'
import { seedIfNeeded } from '../seed'

const flush = () => new Promise((r) => setTimeout(r, 0))
async function until(f: () => boolean) { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); expect(f()).toBe(true) }
const kv = (): KV & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) } }

/** SDK Firebase simulat: autentificare + Firestore în memorie. */
function fakeSdk(server: MemoryServer, opts: { signInError?: unknown; cancel?: boolean } = {}) {
  let cb: (u: CloudUser | null) => void = () => {}
  let user: CloudUser | null = null
  const sdk: FirebaseSdk = {
    onUser: (f) => { cb = f; queueMicrotask(() => f(user)); return () => {} },
    async signIn() {
      if (opts.signInError) throw opts.signInError
      if (opts.cancel) return false
      user = { uid: 'vic', name: 'Vic', email: 'vic@example.com' }; cb(user); return true
    },
    async signOut() { user = null; cb(null) },
    store: () => server.client(),
  }
  return sdk
}

let n = 0
async function setup(server = new MemoryServer(), opts = {}) {
  const local = createLocalRepos(new JarvisDB(`cm-${n++}`))
  await seedIfNeeded(local)
  const store = kv()
  const m = new CloudManager(local, async () => fakeSdk(server, opts), store)
  const states: string[] = []
  m.subscribe((s) => states.push(s.status))
  await m.start(); await flush()
  return { m, local, store, server, states }
}

describe('configurație Firebase', () => {
  it('lipsă → null (aplicația rămâne locală)', () => {
    expect(readFirebaseConfig({})).toBeNull()
    expect(readFirebaseConfig({ VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_PROJECT_ID: '' , VITE_FIREBASE_APP_ID: 'a' })).toBeNull()
  })
  it('completă → config, authDomain implicit', () => {
    expect(readFirebaseConfig({ VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_PROJECT_ID: 'jarvis-vic', VITE_FIREBASE_APP_ID: 'a' }))
      .toMatchObject({ apiKey: 'k', projectId: 'jarvis-vic', authDomain: 'jarvis-vic.firebaseapp.com' })
  })
})

describe('CloudManager', () => {
  it('fără configurație: off, repo-urile locale', () => {
    const local = createLocalRepos(new JarvisDB(`cm-${n++}`))
    const m = new CloudManager(local, null, kv())
    expect(m.get().status).toBe('off')
    expect(m.get().repos).toBe(local)
  })

  it('conectare → migrare → repo-uri cloud; deconectare → înapoi local', async () => {
    const { m, local, store, server, states } = await setup()
    expect(m.get().status).toBe('signedOut')
    await local.tasks.create({ title: 'Local', notes: '', priority: 2, hasTime: false, subtasks: [], done: false })
    await m.signIn(); await until(() => m.get().status === 'on')
    expect(states).toContain('migrating')
    expect(m.get().status).toBe('on')
    expect(m.get().repos).not.toBe(local)
    expect(m.get().migration?.added).toBeGreaterThanOrEqual(4)
    expect(server.col('tasks').size).toBe(1)
    expect((await m.get().repos.tasks.list())[0]?.title).toBe('Local')
    expect(store.m.get('jarvis.cloud.uid')).toBe('vic')
    expect(m.expectsUser).toBe(true)
    await m.signOut(); await until(() => m.get().status === 'signedOut')
    expect(m.get().status).toBe('signedOut')
    expect(m.get().repos).toBe(local)
    expect(m.expectsUser).toBe(false)
  })

  it('a doua conectare pe același dispozitiv nu mai migrează', async () => {
    const { m, server } = await setup()
    await m.signIn(); await until(() => m.get().status === 'on')
    await m.signOut(); await until(() => m.get().status === 'signedOut')
    const w = server.writes
    await m.signIn(); await until(() => m.get().status === 'on')
    expect(server.writes).toBe(w)
  })

  it('eroare la conectare → mesaj în română', async () => {
    const { m } = await setup(new MemoryServer(), { signInError: { code: 'auth/unauthorized-domain' } })
    await m.signIn()
    expect(m.get().status).toBe('signedOut')
    expect(m.get().error).toMatch(/Authorized domains/)
  })

  it('fereastră închisă → revine fără eroare', async () => {
    const { m } = await setup(new MemoryServer(), { cancel: true })
    await m.signIn()
    expect(m.get().status).toBe('signedOut')
    expect(m.get().error).toBeUndefined()
  })
})
