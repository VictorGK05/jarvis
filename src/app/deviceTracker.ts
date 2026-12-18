import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useRepos } from '../data'
import type { Repos } from '../data/repos'
import type { DeviceContext } from '../data/models'
import { detectDevice, getDeviceId, setDeviceId } from '../lib/device'
import { modules } from '../modules/registry'

// o singură înregistrare per instanță de repos (StrictMode rulează efectele de 2 ori)
const registering = new WeakMap<Repos, Promise<string>>()

/** Înregistrează acest browser ca dispozitiv (o dată) și întoarce id-ul lui. */
export function ensureDevice(repos: Repos, ua = navigator.userAgent, touch = navigator.maxTouchPoints ?? 0): Promise<string> {
  let p = registering.get(repos)
  if (!p) {
    p = (async () => {
      const id = getDeviceId()
      const now = Date.now()
      if (id && (await repos.devices.get(id))) {
        await repos.devices.update(id, { lastSeenAt: now })
        return id
      }
      const info = detectDevice(ua, touch)
      const d = await repos.devices.create({ name: info.name, kind: info.kind, platform: info.platform, lastSeenAt: now })
      setDeviceId(d.id)
      return d.id
    })()
    registering.set(repos, p)
  }
  return p
}

/** Ce înseamnă ruta curentă (notiță / proiect / design / modul). */
export async function contextFor(repos: Repos, path: string): Promise<{ module?: string; context?: DeviceContext }> {
  const [, seg, id] = path.split('/')
  if (seg === 'notite' && id) { const n = await repos.notes.get(id); return { module: 'notes', context: n && { type: 'note', id, label: n.title || 'Fără titlu', path } } }
  if (seg === 'proiecte' && id) { const p = await repos.projects.get(id); return { module: 'projects', context: p && { type: 'project', id, label: p.name, path } } }
  if (seg === 'design3d' && id) { const d = await repos.designs.get(id); return { module: 'design', context: d && { type: 'design', id, label: d.name, path } } }
  const m = modules.find((x) => x.path === path)
  return { module: m?.id }
}

/** Ține minte unde a rămas Vic pe acest dispozitiv. */
export function useDeviceTracker(): void {
  const repos = useRepos()
  const { pathname } = useLocation()
  const last = useRef<{ path: string; repos?: Repos }>({ path: '' })
  useEffect(() => {
    // și la schimbarea sursei de date (conectare / deconectare cloud)
    if (pathname === last.current.path && repos === last.current.repos) return
    last.current = { path: pathname, repos }
    void (async () => {
      try {
        let id = await ensureDevice(repos)
        // după „Șterge tot” sau import cu înlocuire, rândul dispozitivului poate lipsi → îl recreăm
        if (!(await repos.devices.get(id))) { registering.delete(repos); id = await ensureDevice(repos) }
        const { module, context } = await contextFor(repos, pathname)
        // contextul concret (notiță/proiect/design) rămâne până deschideți altul
        await repos.devices.update(id, { lastSeenAt: Date.now(), ...(module ? { lastModule: module } : {}), ...(context ? { lastContext: context } : {}) })
      } catch (e) { console.warn('Dispozitiv: actualizare eșuată', e) }
    })()
  }, [pathname, repos])
}
