/** Configurația web Firebase (publică — nu e un secret). Lipsă → aplicația rămâne doar locală. */
export interface FirebaseWebConfig {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
  storageBucket?: string
  messagingSenderId?: string
}

/** Citește VITE_FIREBASE_* (din `.env.production` sau mediul de build). */
export function readFirebaseConfig(env: Record<string, unknown>): FirebaseWebConfig | null {
  const g = (k: string) => { const v = env[`VITE_FIREBASE_${k}`]; return typeof v === 'string' && v.trim() ? v.trim() : undefined }
  const apiKey = g('API_KEY'), projectId = g('PROJECT_ID'), appId = g('APP_ID')
  if (!apiKey || !projectId || !appId) return null
  return {
    apiKey, projectId, appId,
    authDomain: g('AUTH_DOMAIN') ?? `${projectId}.firebaseapp.com`,
    storageBucket: g('STORAGE_BUCKET'),
    messagingSenderId: g('MESSAGING_SENDER_ID'),
  }
}
