import type { Repos } from './repos'

/** Proiectele inițiale ale lui Vic. Se creează o singură dată, la prima pornire. */
export const INITIAL_PROJECTS = [
  { name: 'Shrink Ray For Animals (Roblox)', color: '#00e5ff', description: 'Joc Roblox.' },
  { name: 'Printuri 3D', color: '#ffb627', description: 'Modele și printuri 3D.' },
  { name: 'Kuma', color: '#ff4d3d', description: 'Magazinul Kuma.' },
]

// o singură rulare per instanță de repos (React StrictMode rulează efectele de 2 ori în dev)
const running = new WeakMap<Repos, Promise<void>>()

export function seedIfNeeded(repos: Repos): Promise<void> {
  let p = running.get(repos)
  if (!p) {
    p = doSeed(repos)
    running.set(repos, p)
  }
  return p
}

async function doSeed(repos: Repos): Promise<void> {
  const s = await repos.settings.get()
  if (s.seeded) return
  // marcăm întâi, ca un al doilea tab deschis simultan să nu dubleze proiectele
  await repos.settings.update({ seeded: true })
  for (const p of INITIAL_PROJECTS) {
    await repos.projects.create({ ...p, status: 'activ' })
  }
}
