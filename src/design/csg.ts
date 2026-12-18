/**
 * Geometrie cu operații booleene (adunare / scădere: găuri, cavități, matrițe) prin manifold-3d (WASM).
 * Se încarcă leneș, doar când e nevoie de un model liber.
 */
import type { Vec3 } from './geometry'
import wasmUrl from 'manifold-3d/manifold.wasm?url'

type Wasm = Awaited<ReturnType<typeof import('manifold-3d').default>>
let wasm: Wasm | undefined
let loading: Promise<Wasm> | undefined

/** Încarcă motorul CSG (o singură dată). */
export function loadCsg(): Promise<Wasm> {
  if (wasm) return Promise.resolve(wasm)
  loading ??= (async () => {
    const { default: Module } = await import('manifold-3d')
    // în teste (Node) fișierul .wasm e găsit singur; în browser îl servește Vite
    const w = await (import.meta.env.MODE === 'test' ? Module() : Module({ locateFile: () => wasmUrl }))
    w.setup()
    wasm = w
    return w
  })()
  return loading
}

export const csgReady = () => !!wasm
export function csg(): Wasm {
  if (!wasm) throw new Error('Motorul 3D nu e încărcat încă (loadCsg).')
  return wasm
}

export type Solid = InstanceType<Wasm['Manifold']>

/** Plasa unui solid → triunghiuri (pentru vizualizare, volum, STL). */
export function solidTriangles(m: Solid): Vec3[][] {
  const mesh = m.getMesh()
  const n = mesh.numProp
  const v = mesh.vertProperties
  const tv = mesh.triVerts
  const P = (i: number): Vec3 => [v[i * n]!, v[i * n + 1]!, v[i * n + 2]!]
  const tris: Vec3[][] = []
  for (let i = 0; i < tv.length; i += 3) tris.push([P(tv[i]!), P(tv[i + 1]!), P(tv[i + 2]!)])
  return tris
}
