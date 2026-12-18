/**
 * SINGURUL fișier care importă SDK-ul Firebase. Se încarcă leneș (chunk separat),
 * doar dacă există configurație — fără ea, aplicația nu descarcă nimic din Firebase.
 */
import { initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, indexedDBLocalPersistence,
  initializeAuth, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut,
} from 'firebase/auth'
import {
  collection, deleteDoc, doc, getDocsFromServer, initializeFirestore, memoryLocalCache, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, setDoc, writeBatch, type Firestore,
} from 'firebase/firestore'
import type { FirebaseWebConfig } from './config'
import type { CloudChange, CloudStore, Row } from './store'

export interface CloudUser { uid: string; name: string; email: string; photo?: string }

export interface FirebaseSdk {
  onUser(cb: (u: CloudUser | null) => void): () => void
  /** false = utilizatorul a închis fereastra */
  signIn(): Promise<boolean>
  signOut(): Promise<void>
  store(uid: string): CloudStore
}

export function firestoreStore(db: Firestore, uid: string): CloudStore {
  const col = (c: string) => collection(db, 'users', uid, c)
  return {
    listen(c, cb, onError) {
      return onSnapshot(col(c), (snap) => {
        const changes: CloudChange[] = snap.docChanges().map((ch) =>
          ch.type === 'removed' ? { type: 'delete', id: ch.doc.id } : { type: 'set', id: ch.doc.id, data: ch.doc.data() as Row })
        cb(changes)
      }, onError)
    },
    set: (c, row) => setDoc(doc(col(c), row.id), row),
    async setMany(c, rows) {
      for (let i = 0; i < rows.length; i += 400) {
        const b = writeBatch(db)
        for (const r of rows.slice(i, i + 400)) b.set(doc(col(c), r.id), r)
        await b.commit()
      }
    },
    delete: (c, id) => deleteDoc(doc(col(c), id)),
    async fetchAll(c) { return (await getDocsFromServer(col(c))).docs.map((d) => d.data() as Row) },
  }
}

export function connectFirebase(cfg: FirebaseWebConfig): FirebaseSdk {
  const app = initializeApp(cfg)
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  })
  auth.languageCode = 'ro'
  let db: Firestore
  try {
    // cache local persistent → datele din cloud merg și offline, pe mai multe taburi
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }), ignoreUndefinedProperties: true })
  } catch {
    db = initializeFirestore(app, { localCache: memoryLocalCache(), ignoreUndefinedProperties: true })
  }
  return {
    onUser: (cb) => onAuthStateChanged(auth, (u) =>
      cb(u ? { uid: u.uid, name: u.displayName ?? 'Utilizator', email: u.email ?? '', photo: u.photoURL ?? undefined } : null)),
    async signIn() {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      try {
        await signInWithPopup(auth, provider)
        return true
      } catch (e) {
        const code = (e as { code?: string }).code
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false
        // ferestrele pop-up blocate (ex. aplicație instalată pe iPhone) → redirecționare
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') { await signInWithRedirect(auth, provider); return true }
        throw e
      }
    },
    signOut: () => signOut(auth),
    store: (uid) => firestoreStore(db, uid),
  }
}
