import type { Part, Vec3 } from './geometry'
import type { MaterialId } from './materials'

/**
 * Șabloane parametrice. Fiecare = parametri (cu limite) + build(params) → piese.
 * Un șablon nou = o intrare în TEMPLATES.
 */
export interface ParamDef {
  key: string
  label: string
  unit: 'mm' | '°' | 'buc' | 'da/nu'
  min: number
  max: number
  step: number
  default: number
  /** cuvinte prin care Vic se referă la parametru („înălțime”, „pereți”…), normalizate */
  aliases: string[]
}

export type Params = Record<string, number>

export interface Template {
  id: string
  name: string
  /** cuvinte-cheie normalizate (fără diacritice) */
  keywords: string[]
  description: string
  params: ParamDef[]
  build: (p: Params) => Part[]
  /** piesă funcțională (umplutură mai mare) sau decorativă */
  functional: boolean
  material: MaterialId
  supports: (p: Params) => boolean
  orientation: string
}

const box = (size: Vec3, at: Vec3): Part => ({ kind: 'box', size, at })

/** 4 pereți ai unei cutii (fără fund), fără suprapuneri. */
function walls(x: number, y: number, z: number, L: number, W: number, H: number, t: number): Part[] {
  return [
    box([L, t, H], [x, y, z]),
    box([L, t, H], [x, y + W - t, z]),
    box([t, W - 2 * t, H], [x, y + t, z]),
    box([t, W - 2 * t, H], [x + L - t, y + t, z]),
  ]
}

/** Capac așezat lângă cutie, cu buză interioară (joc 0,3 mm). */
function lid(x: number, L: number, W: number, t: number): Part[] {
  const gap = 0.3
  return [box([L, W, t], [x, 0, 0]), ...walls(x + t + gap, t + gap, t, L - 2 * t - 2 * gap, W - 2 * t - 2 * gap, 4, Math.max(1.2, t * 0.8))]
}

const P = (key: string, label: string, unit: ParamDef['unit'], min: number, max: number, def: number, aliases: string[], step = 1): ParamDef =>
  ({ key, label, unit, min, max, step, default: def, aliases })

const LUNG = ['lungime', 'lungimea', 'lung', 'lunga']
const LAT = ['latime', 'latimea', 'lat', 'lata']
const INALT = ['inaltime', 'inaltimea', 'inalt', 'inalta']
const PERETE = ['perete', 'pereti', 'peretii', 'grosime perete', 'grosimea peretilor']
const GROS = ['grosime', 'grosimea', 'gros', 'groasa']
const CAPAC = ['capac', 'capacul']

export const TEMPLATES: Template[] = [
  {
    id: 'cutie', name: 'Cutie', keywords: ['cutie', 'cutiuta', 'box', 'recipient', 'cutia'],
    description: 'Cutie dreptunghiulară, cu sau fără capac.',
    params: [P('L', 'Lungime', 'mm', 20, 300, 80, LUNG), P('W', 'Lățime', 'mm', 20, 300, 60, LAT), P('H', 'Înălțime', 'mm', 10, 250, 40, INALT),
      P('t', 'Perete', 'mm', 0.8, 6, 2, PERETE, 0.2), P('capac', 'Capac', 'da/nu', 0, 1, 0, CAPAC)],
    build: ({ L, W, H, t, capac }) => [box([L!, W!, t!], [0, 0, 0]), ...walls(0, 0, t!, L!, W!, H! - t!, t!), ...(capac ? lid(L! + 10, L!, W!, t!) : [])],
    functional: false, material: 'PLA', supports: () => false, orientation: 'Cu fundul pe platou; capacul cu fața plată în jos.',
  },
  {
    id: 'organizator', name: 'Organizator', keywords: ['organizator', 'compartiment', 'compartimente', 'sertar', 'separator', 'separatoare'],
    description: 'Tavă cu compartimente egale, pentru sertar sau birou.',
    params: [P('L', 'Lungime', 'mm', 40, 300, 150, LUNG), P('W', 'Lățime', 'mm', 30, 300, 100, LAT), P('H', 'Înălțime', 'mm', 10, 150, 50, INALT),
      P('t', 'Perete', 'mm', 0.8, 5, 1.6, PERETE, 0.2), P('n', 'Compartimente', 'buc', 1, 12, 3, ['compartimente', 'compartiment', 'compartimentele', 'despartituri'])],
    build: ({ L, W, H, t, n }) => {
      // cel puțin 2 mm pe compartiment
      const cells = Math.max(1, Math.min(Math.round(n!), Math.floor((L! - t!) / (t! + 2))))
      const cell = (L! - 2 * t! - (cells - 1) * t!) / cells
      const dividers = Array.from({ length: cells - 1 }, (_, i) => box([t!, W! - 2 * t!, H! - t!], [t! + (i + 1) * cell + i * t!, t!, t!]))
      return [box([L!, W!, t!], [0, 0, 0]), ...walls(0, 0, t!, L!, W!, H! - t!, t!), ...dividers]
    },
    functional: false, material: 'PLA', supports: () => false, orientation: 'Cu fundul pe platou.',
  },
  {
    id: 'suport-telefon', name: 'Suport telefon', keywords: ['telefon', 'tableta', 'stand', 'telefonul', 'mobil'],
    description: 'Suport înclinat pentru telefon sau tabletă, cu buză în față.',
    params: [P('w', 'Lățime', 'mm', 30, 250, 70, LAT), P('a', 'Unghi', '°', 45, 85, 65, ['unghi', 'unghiul', 'inclinare', 'inclinatie']),
      P('h', 'Înălțime spate', 'mm', 40, 250, 90, INALT), P('t', 'Grosime', 'mm', 2, 10, 4, [...GROS, ...PERETE], 0.5),
      P('d', 'Grosime telefon', 'mm', 6, 30, 12, ['grosime telefon', 'telefon', 'locas', 'fanta', 'slot']),
      P('lip', 'Buză', 'mm', 5, 40, 12, ['buza', 'buza din fata', 'margine'])],
    build: ({ w, a, h, t, d, lip }) => {
      const rad = (a! * Math.PI) / 180
      const yb = 10 + t! + d!
      const run = t! / Math.sin(rad)
      const top = [yb + h! * Math.cos(rad), t! + h! * Math.sin(rad)] as const
      const depth = top[0] + run + 8
      return [
        box([w!, depth, t!], [0, 0, 0]),
        box([w!, t!, lip!], [0, 10, t!]),
        { kind: 'prism', x: 0, length: w!, profile: [[yb, t!], [yb + run, t!], [top[0] + run, top[1]], [top[0], top[1]]] },
      ]
    },
    functional: true, material: 'PETG', supports: (p) => p.a! < 50, orientation: 'Culcat pe o parte laterală (fața de lățime pe platou) — fără suporturi, straturi mai rezistente.',
  },
  {
    id: 'carlig', name: 'Cârlig de perete', keywords: ['carlig', 'carlige', 'agatatoare', 'cuier', 'agat', 'hook'],
    description: 'Cârlig cu placă de prindere și braț cu vârf ridicat.',
    params: [P('w', 'Lățime', 'mm', 8, 80, 20, LAT), P('H', 'Înălțime placă', 'mm', 20, 150, 60, INALT), P('t', 'Grosime', 'mm', 3, 12, 5, GROS, 0.5),
      P('L', 'Lungime braț', 'mm', 10, 120, 30, [...LUNG, 'brat', 'bratul']), P('tip', 'Vârf', 'mm', 0, 40, 12, ['varf', 'varful'])],
    build: ({ w, H, t, L, tip }) => [
      box([w!, t!, H!], [0, 0, 0]),
      box([w!, L!, t!], [0, t!, 0]),
      ...(tip! > 0 ? [box([w!, t!, tip!], [0, L!, t!])] : []),
    ],
    functional: true, material: 'PETG', supports: () => false, orientation: 'Culcat pe o parte laterală, ca forma „L” să stea pe platou — fără suporturi.',
  },
  {
    id: 'coltar', name: 'Suport în L (colțar)', keywords: ['coltar', 'bracket', 'extensie', 'colt', 'l', 'echer'],
    description: 'Colțar în L pentru prins rafturi/plăci, cu întăritură opțională.',
    params: [P('A', 'Latura bază', 'mm', 15, 200, 50, ['baza', 'latura', ...LUNG]), P('B', 'Latura perete', 'mm', 15, 200, 50, ['perete vertical', ...INALT]),
      P('w', 'Lățime', 'mm', 8, 100, 20, LAT), P('t', 'Grosime', 'mm', 2, 12, 4, GROS, 0.5),
      P('rib', 'Întăritură', 'da/nu', 0, 1, 1, ['intaritura', 'nervura', 'intarire'])],
    build: ({ A, B, w, t, rib }) => {
      const g = Math.min(A!, B!) * 0.6 - t!
      return [
        box([w!, A!, t!], [0, 0, 0]),
        box([w!, t!, B! - t!], [0, 0, t!]),
        ...(rib && g > 2 ? [{ kind: 'prism' as const, x: (w! - t!) / 2, length: t!, profile: [[t!, t!], [t! + g, t!], [t!, t! + g]] as [number, number][] }] : []),
      ]
    },
    functional: true, material: 'PETG', supports: () => false, orientation: 'Culcat pe o latură (profilul „L” pe platou) — straturile în lungul brațelor, rezistență maximă.',
  },
  {
    id: 'saiba', name: 'Distanțier / șaibă', keywords: ['saiba', 'saibe', 'distantier', 'distantiere', 'spacer', 'inel', 'bucsa'],
    description: 'Inel / distanțier cilindric cu gaură.',
    params: [P('D', 'Diametru exterior', 'mm', 4, 150, 20, ['diametru', 'diametrul', 'diametru exterior']), P('d', 'Gaură', 'mm', 1, 140, 8.5, ['gaura', 'gaurii', 'diametru interior', 'orificiu'], 0.1),
      P('h', 'Înălțime', 'mm', 0.6, 100, 3, [...INALT, ...GROS], 0.2)],
    build: ({ D, d, h }) => [{ kind: 'tube', r: D! / 2, ri: Math.min(d!, D! - 1.2) / 2, h: h!, at: [0, 0, 0] }],
    functional: true, material: 'PETG', supports: () => false, orientation: 'Culcat, cu fața plată pe platou.',
  },
  {
    id: 'ghiveci', name: 'Ghiveci', keywords: ['ghiveci', 'ghivece', 'vas', 'planta', 'plante', 'flori', 'floare'],
    description: 'Ghiveci rotund cu gaură de scurgere.',
    params: [P('D', 'Diametru', 'mm', 30, 250, 100, ['diametru', 'diametrul', ...LAT]), P('H', 'Înălțime', 'mm', 20, 250, 90, INALT),
      P('t', 'Perete', 'mm', 1.2, 6, 2.4, PERETE, 0.2), P('hole', 'Gaură scurgere', 'mm', 0, 30, 10, ['gaura', 'scurgere', 'gaura de scurgere'])],
    build: ({ D, H, t, hole }) => [
      hole! > 0 ? { kind: 'tube', r: D! / 2, ri: Math.min(hole! / 2, D! / 2 - 5), h: t!, at: [0, 0, 0] } : { kind: 'cyl', r: D! / 2, h: t!, at: [0, 0, 0] },
      { kind: 'tube', r: D! / 2, ri: D! / 2 - t!, h: H! - t!, at: [0, 0, t!] },
    ],
    functional: false, material: 'PETG', supports: () => false, orientation: 'Cu fundul pe platou. PETG dacă stă afară sau udați des.',
  },
  {
    id: 'carcasa', name: 'Carcasă', keywords: ['carcasa', 'carcase', 'enclosure', 'arduino', 'electronica', 'placa de baza', 'raspberry'],
    description: 'Carcasă cu capac și stâlpi pentru șuruburi (electronică).',
    params: [P('L', 'Lungime', 'mm', 30, 250, 100, LUNG), P('W', 'Lățime', 'mm', 30, 250, 70, LAT), P('H', 'Înălțime', 'mm', 15, 150, 35, INALT),
      P('t', 'Perete', 'mm', 1.2, 5, 2, PERETE, 0.2), P('posts', 'Stâlpi', 'da/nu', 0, 1, 1, ['stalpi', 'stalpii', 'suruburi'])],
    build: ({ L, W, H, t, posts }) => {
      const ph = (H! - t!) * 0.4
      const o = t! + 5
      const post = (x: number, y: number): Part => ({ kind: 'tube', r: 3.5, ri: 1.4, h: ph, at: [x, y, t!] })
      return [
        box([L!, W!, t!], [0, 0, 0]), ...walls(0, 0, t!, L!, W!, H! - t!, t!),
        ...(posts ? [post(o, o), post(L! - o, o), post(o, W! - o), post(L! - o, W! - o)] : []),
        ...lid(L! + 10, L!, W!, t!),
      ]
    },
    functional: true, material: 'PETG', supports: () => false, orientation: 'Cutia cu fundul pe platou, capacul cu fața plată în jos.',
  },
  {
    id: 'placa', name: 'Placă / plăcuță', keywords: ['placa', 'placuta', 'eticheta', 'semn', 'tablita', 'indicator'],
    description: 'Plăcuță dreptunghiulară cu bordură în relief.',
    params: [P('L', 'Lungime', 'mm', 20, 300, 120, LUNG), P('W', 'Lățime', 'mm', 10, 200, 40, [...LAT, ...INALT]), P('t', 'Grosime', 'mm', 1, 10, 3, GROS, 0.5),
      P('b', 'Bordură', 'mm', 0, 10, 2, ['bordura', 'margine', 'rama'], 0.5)],
    build: ({ L, W, t, b }) => [box([L!, W!, t!], [0, 0, 0]), ...(b! > 0 ? walls(0, 0, t!, L!, W!, 1.5, b!) : [])],
    functional: false, material: 'PLA', supports: () => false, orientation: 'Culcată, cu fața plată pe platou.',
  },
  {
    id: 'bobina', name: 'Suport bobină filament', keywords: ['bobina', 'bobine', 'spool', 'rola', 'filament'],
    description: 'Suport cu două montanți și ax pentru o bobină de filament.',
    params: [P('S', 'Lățime bobină', 'mm', 40, 120, 75, ['latime bobina', ...LAT]), P('Dsp', 'Diametru bobină', 'mm', 100, 300, 200, ['diametru bobina', 'diametru', 'diametrul']),
      P('ax', 'Diametru ax', 'mm', 15, 60, 30, ['ax', 'axul', 'diametru ax']), P('t', 'Grosime', 'mm', 4, 15, 6, GROS, 0.5), P('D', 'Adâncime', 'mm', 30, 150, 60, ['adancime', 'baza'])],
    build: ({ S, Dsp, ax, t, D }) => {
      const hc = Dsp! / 2 + 10
      const width = S! + 10
      return [
        box([width + 2 * t!, D!, t!], [0, 0, 0]),
        box([t!, D!, hc], [0, 0, t!]),
        box([t!, D!, hc], [width + t!, 0, t!]),
        { kind: 'cyl', axis: 'x', r: ax! / 2, h: width, at: [t!, D! / 2, t! + hc - ax! / 2 - 3] },
      ]
    },
    functional: true, material: 'PETG', supports: () => true, orientation: 'Axul se printează separat, culcat; montanții în picioare. Suporturi doar sub ax, dacă îl printați asamblat.',
  },
]

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id)

export const defaults = (t: Template): Params => Object.fromEntries(t.params.map((p) => [p.key, p.default]))

/** Limitează un parametru la intervalul permis, rotunjit la pas. */
export function clampParam(def: ParamDef, v: number): number {
  const c = Math.min(def.max, Math.max(def.min, v))
  return Number((Math.round(c / def.step) * def.step).toFixed(2))
}
