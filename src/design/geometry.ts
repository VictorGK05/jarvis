/**
 * Geometrie simplă pentru design 3D: piese (cutii, cilindri, tuburi, prisme) → plasă de triunghiuri.
 * Unități: mm. Axa Z = în sus, platoul imprimantei = planul z = 0.
 * Piesele unui șablon NU se suprapun (volumul = suma volumelor), slicerele le unesc oricum.
 */
export type Vec3 = [number, number, number]

export type Part =
  /** paralelipiped; `at` = colțul minim */
  | { kind: 'box'; size: Vec3; at: Vec3 }
  /** cilindru; `at` = centrul bazei; axa z (implicit) sau x */
  | { kind: 'cyl'; r: number; h: number; at: Vec3; axis?: 'z' | 'x' }
  /** tub (cilindru gol), axa z; `at` = centrul bazei */
  | { kind: 'tube'; r: number; ri: number; h: number; at: Vec3 }
  /** profil CONVEX în planul YZ, extrudat pe X de la `x` pe lungimea `length` */
  | { kind: 'prism'; profile: [number, number][]; x: number; length: number }
  /** triunghiuri gata calculate (modelele libere, construite cu CSG) */
  | { kind: 'mesh'; tris: Vec3[][] }

export const SEGMENTS = 48

/** Triunghiurile unei piese (ordine anti-orar privită din exterior). */
export function partTriangles(p: Part): Vec3[][] {
  const tris: Vec3[][] = []
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => { tris.push([a, b, c], [a, c, d]) }
  switch (p.kind) {
    case 'mesh': return p.tris
    case 'box': {
      const [x, y, z] = p.at
      const [w, d, h] = p.size
      const P = (i: number, j: number, k: number): Vec3 => [x + i * w, y + j * d, z + k * h]
      quad(P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)) // jos
      quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)) // sus
      quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)) // față (y min)
      quad(P(1, 1, 0), P(0, 1, 0), P(0, 1, 1), P(1, 1, 1)) // spate
      quad(P(0, 1, 0), P(0, 0, 0), P(0, 0, 1), P(0, 1, 1)) // stânga
      quad(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)) // dreapta
      break
    }
    case 'cyl': {
      const [cx, cy, cz] = p.at
      const pt = (a: number, t: number): Vec3 =>
        p.axis === 'x'
          ? [cx + t, cy + Math.cos(a) * p.r, cz + Math.sin(a) * p.r]
          : [cx + Math.cos(a) * p.r, cy + Math.sin(a) * p.r, cz + t]
      const c0: Vec3 = [cx, cy, cz]
      const c1: Vec3 = p.axis === 'x' ? [cx + p.h, cy, cz] : [cx, cy, cz + p.h]
      for (let i = 0; i < SEGMENTS; i++) {
        const a0 = (i / SEGMENTS) * 2 * Math.PI
        const a1 = ((i + 1) / SEGMENTS) * 2 * Math.PI
        const [b0, b1, t0, t1] = [pt(a0, 0), pt(a1, 0), pt(a0, p.h), pt(a1, p.h)]
        tris.push([c0, b1, b0], [c1, t0, t1])
        quad(b0, b1, t1, t0)
      }
      break
    }
    case 'tube': {
      const [cx, cy, cz] = p.at
      const pt = (r: number, a: number, z: number): Vec3 => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + z]
      for (let i = 0; i < SEGMENTS; i++) {
        const a0 = (i / SEGMENTS) * 2 * Math.PI
        const a1 = ((i + 1) / SEGMENTS) * 2 * Math.PI
        quad(pt(p.r, a0, 0), pt(p.r, a1, 0), pt(p.r, a1, p.h), pt(p.r, a0, p.h)) // exterior
        quad(pt(p.ri, a1, 0), pt(p.ri, a0, 0), pt(p.ri, a0, p.h), pt(p.ri, a1, p.h)) // interior
        quad(pt(p.r, a0, p.h), pt(p.r, a1, p.h), pt(p.ri, a1, p.h), pt(p.ri, a0, p.h)) // sus
        quad(pt(p.r, a1, 0), pt(p.r, a0, 0), pt(p.ri, a0, 0), pt(p.ri, a1, 0)) // jos
      }
      break
    }
    case 'prism': {
      // profilul trebuie să fie anti-orar în planul YZ privit dinspre +X
      const prof = polygonArea(p.profile) < 0 ? [...p.profile].reverse() : p.profile
      const A = (q: [number, number]): Vec3 => [p.x, q[0], q[1]]
      const B = (q: [number, number]): Vec3 => [p.x + p.length, q[0], q[1]]
      for (let i = 1; i < prof.length - 1; i++) {
        tris.push([A(prof[0]!), A(prof[i + 1]!), A(prof[i]!)]) // capătul -X
        tris.push([B(prof[0]!), B(prof[i]!), B(prof[i + 1]!)]) // capătul +X
      }
      for (let i = 0; i < prof.length; i++) {
        const q0 = prof[i]!
        const q1 = prof[(i + 1) % prof.length]!
        quad(A(q0), A(q1), B(q1), B(q0))
      }
      break
    }
  }
  return tris
}

/** Aria (cu semn) a unui poligon 2D — pozitivă dacă e anti-orar. */
export function polygonArea(pts: [number, number][]): number {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i]!
    const [x1, y1] = pts[(i + 1) % pts.length]!
    s += x0 * y1 - x1 * y0
  }
  return s / 2
}

/** Plasa întregului model. */
export const meshOf = (parts: Part[]) => parts.flatMap(partTriangles)

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2])

/** Volum (mm³) — teorema divergenței pe plasă (corect pentru piese închise, nesuprapuse). */
export const volume = (tris: Vec3[][]) => Math.abs(signedVolume(tris))

/** Volum cu semn: pozitiv dacă triunghiurile sunt orientate spre exterior. */
export function signedVolume(tris: Vec3[][]): number {
  let v = 0
  for (const [a, b, c] of tris) v += (a![0] * (b![1] * c![2] - b![2] * c![1]) - a![1] * (b![0] * c![2] - b![2] * c![0]) + a![2] * (b![0] * c![1] - b![1] * c![0])) / 6
  return v
}

/** Aria suprafeței (mm²). */
export const surfaceArea = (tris: Vec3[][]) => tris.reduce((s, [a, b, c]) => s + len(cross(sub(b!, a!), sub(c!, a!))) / 2, 0)

/** Cutia care cuprinde modelul. */
export function bounds(tris: Vec3[][]): { min: Vec3; max: Vec3; size: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity]
  const max: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const t of tris) for (const p of t) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i]!, p[i]!); max[i] = Math.max(max[i]!, p[i]!) }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] }
}

/** Export STL binar (formatul pe care îl citește orice slicer). */
export function toSTL(tris: Vec3[][], name = 'jarvis'): ArrayBuffer {
  const buf = new ArrayBuffer(84 + tris.length * 50)
  const dv = new DataView(buf)
  const header = `JARVIS ${name}`.slice(0, 80)
  for (let i = 0; i < header.length; i++) dv.setUint8(i, header.charCodeAt(i) & 0x7f)
  dv.setUint32(80, tris.length, true)
  let o = 84
  for (const [a, b, c] of tris) {
    const n = cross(sub(b!, a!), sub(c!, a!))
    const l = len(n) || 1
    for (const v of [[n[0] / l, n[1] / l, n[2] / l], a!, b!, c!]) for (let i = 0; i < 3; i++) { dv.setFloat32(o, v[i]!, true); o += 4 }
    dv.setUint16(o, 0, true)
    o += 2
  }
  return buf
}

/**
 * Date pentru randare: poziții plate (x,y,z pe vârf) cu modelul centrat pe platou
 * (centru XY în 0, baza la z = 0) + dimensiuni.
 */
export function renderBuffers(tris: Vec3[][]): { positions: Float32Array; size: Vec3 } {
  const b = bounds(tris)
  const cx = (b.min[0] + b.max[0]) / 2
  const cy = (b.min[1] + b.max[1]) / 2
  const positions = new Float32Array(tris.length * 9)
  let o = 0
  for (const t of tris) for (const p of t) { positions[o++] = p[0] - cx; positions[o++] = p[1] - cy; positions[o++] = p[2] - b.min[2] }
  return { positions, size: b.size }
}
