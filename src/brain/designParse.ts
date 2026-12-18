import { normalize } from '../lib/text'
import { readNumber } from './dates'
import { TEMPLATES } from '../design/templates'
import { MATERIAL_IDS } from '../design/materials'
import type { Command, DesignChange } from './types'

/** Toate cuvintele prin care se pot numi parametrii (din șabloane), cele mai lungi primele. */
const DIMS = [...new Set(TEMPLATES.flatMap((t) => t.params.flatMap((p) => p.aliases)))].sort((a, b) => b.length - a.length)

/** „mai înalt” → înălțime +, „mai scund” → înălțime − … */
const COMPARATIVES: [RegExp, string, 1 | -1][] = [
  [/^(inalt|inalta|sus)$/, 'inaltime', 1], [/^(scund|scunda|jos|mic de inaltime)$/, 'inaltime', -1],
  [/^(lat|lata)$/, 'latime', 1], [/^(ingust|ingusta|strimt|stramt|stramta)$/, 'latime', -1],
  [/^(lung|lunga)$/, 'lungime', 1], [/^(scurt|scurta)$/, 'lungime', -1],
  [/^(gros|groasa)$/, 'grosime', 1], [/^(subtire|subtiri)$/, 'grosime', -1],
  [/^(adanc|adanca)$/, 'adancime', 1],
]

/** Număr + unitate de la poziția i: „2 cm” → 20 (mm), „2,5 cm”, „3 mm”, „70 de grade”, „30%”. */
function readMeasure(w: string[], i: number): { mm: number; unit: 'mm' | '%' | 'grade' | ''; len: number } | undefined {
  let value: number
  let len: number
  const dec = /^(\d+)[.,](\d+)$/.exec(w[i] ?? '')
  const pct = /^(\d+(?:[.,]\d+)?)%$/.exec(w[i] ?? '')
  if (pct) return { mm: Number(pct[1]!.replace(',', '.')), unit: '%', len: 1 }
  if (dec) { value = Number(`${dec[1]}.${dec[2]}`); len = 1 }
  else {
    const r = readNumber(w, i)
    if (!r) return
    value = r.value; len = r.len
    if (w[i + len] === 'virgula' || w[i + len] === 'si' && w[i + len + 1] === 'jumatate') {
      if (w[i + len] === 'si') { value += 0.5; len += 2 }
      else { const f = readNumber(w, i + len + 1); if (f) { value += Number(`0.${f.value}`); len += 1 + f.len } }
    }
  }
  let j = i + len
  if (w[j] === 'de') j++
  const u = w[j]
  if (u === 'cm' || /^centimetr/.test(u ?? '')) return { mm: value * 10, unit: 'mm', len: j - i + 1 }
  if (u === 'mm' || /^milimetr/.test(u ?? '')) return { mm: value, unit: 'mm', len: j - i + 1 }
  if (u === 'm' || /^metr/.test(u ?? '')) return { mm: value * 1000, unit: 'mm', len: j - i + 1 }
  if (/^(grade|grad|°)$/.test(u ?? '')) return { mm: value, unit: 'grade', len: j - i + 1 }
  if (/^(%|procente|la suta|procent)$/.test(u ?? '') || (u === 'la' && w[j + 1] === 'suta')) return { mm: value, unit: '%', len: j - i + (u === 'la' ? 2 : 1) }
  // „un”/„o” fără unitate sunt articole, nu numere
  if (/^(un|o|una)$/.test(w[i] ?? '')) return
  return { mm: value, unit: '', len }
}

const firstMeasure = (w: string[], from = 0) => {
  for (let i = from; i < w.length; i++) { const m = readMeasure(w, i); if (m) return { ...m, at: i } }
  return undefined
}

/** Găsește un parametru numit în frază (cel mai lung alias). */
function findDim(s: string): string | undefined {
  return DIMS.find((d) => new RegExp(`(^|\\s)${d}(\\s|$)`).test(s))
}

/**
 * Comenzi pe designul curent: modificări, material, informații, export.
 * Primește textul original (fără corecturi fuzzy, ca „suport”/„lățime” să rămână neatinse).
 */
export function parseDesign(text: string): Command | undefined {
  const s = normalize(text).replace(/(\d),(\d)/g, '$1.$2').replace(/[,!?:]/g, ' ').replace(/(\d)\s*%/g, '$1%').replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  const w = s.split(' ')
  // „vreau să fac un design 3D pentru un suport…” = design nou, nu modificare
  if (/^(vreau|as vrea|hai|am nevoie|imi trebuie|fa-mi|creeaza|proiecteaza|modeleaza)\b/.test(s) && /(design|model|3d|proiect|printez|imprim|sa fac|sa facem)/.test(s) && !/(stl|3mf)/.test(s)) return undefined

  // export
  if (/(^|\s)(exporta|exporteaza|descarca|salveaza|da-mi|genereaza|fa-mi)( si)?( fisierul| modelul| designul)?( ca| in| de)? ?(stl|3mf)(\s|$)/.test(s) || /^(stl|export(a)? stl|fisier(ul)? stl)$/.test(s))
    return { intent: 'design.export' }

  // material
  const mat = MATERIAL_IDS.find((m) => new RegExp(`(^|\\s)${m.toLowerCase()}(\\s|$)`).test(s))
  if (mat && /(^|\s)(din|in|pe|material(ul)?|fa-l|fa-o|schimba|foloseste|pune|printeaza-l|printeaza-o)(\s|$)/.test(s) && !/^(adauga|noteaza|cumpar|cumpara)/.test(s))
    return { intent: 'design.material', material: mat }

  // informații
  if (/^(cat|cate|ce|care|cum)\b/.test(s) && /(cantareste|greutate|masa|grame|costa|cost|pret|dureaza|timp|ore|dimensiuni|marime|mare e|filament|metri|material)/.test(s) && !/(vreme|grade afara|ploua|taskuri|focus)/.test(s)) {
    const topic = /cantareste|greutate|masa|grame/.test(s) ? 'masa' : /costa|cost|pret/.test(s) ? 'cost' : /dureaza|timp|ore/.test(s) ? 'timp'
      : /dimensiuni|marime|mare e/.test(s) ? 'dimensiuni' : /filament|metri/.test(s) ? 'filament' : 'material'
    return { intent: 'design.info', topic }
  }
  if (/^(detalii|info|informatii)( (despre )?(design|model)(ul)?)?$/.test(s)) return { intent: 'design.info', topic: 'general' }

  // nesuportate (deocamdată)
  if (/(rotunjeste|rotunjite|rotunde|tesitura|chamfer|fillet|gaur(a|i) (pentru|de) surub|logo|text pe)/.test(s))
    return { intent: 'design.modify', changes: [], unsupported: /rotunj|rotunde|fillet/.test(s) ? 'colțuri rotunjite' : /tesitura|chamfer/.test(s) ? 'teșituri' : /surub/.test(s) ? 'găuri de șurub' : 'text în relief' }

  const changes: DesignChange[] = []

  // umplutură
  if (/(^|\s)(umplutura|umplutur|infill)/.test(s)) {
    const m = firstMeasure(w)
    if (m) return { intent: 'design.modify', changes: [{ kind: 'infill', value: m.mm }] }
  }

  // capac / stâlpi / întăritură — da/nu
  const tog = /^(adauga|pune|vreau|cu|fa-l cu|fa-o cu|activeaza)( si)?( un| o)? (capac|stalpi|intaritura|nervura)/.exec(s)
    ?? /^(fara|scoate|elimina|sterge|nu vreau|dezactiveaza)( si)?( un| o)? (capac(ul)?|stalpi(i)?|intaritura|nervura)/.exec(s)
  if (tog) return { intent: 'design.modify', changes: [{ kind: 'toggle', dim: tog[4]!.replace(/(ul|i)$/, ''), on: !/^(fara|scoate|elimina|sterge|nu vreau|dezactiveaza)/.test(s) }] }

  // scară: „pune-l pe dublu”, „la jumătate”, „mai mare cu 20%”
  if (/(pe dublu|dubleaza|de doua ori mai mare|dublu)/.test(s) && !findDim(s)) return { intent: 'design.modify', changes: [{ kind: 'scale', factor: 2 }] }
  if (/(la jumatate|injumatateste|de doua ori mai mic)/.test(s) && !findDim(s)) return { intent: 'design.modify', changes: [{ kind: 'scale', factor: 0.5 }] }
  const big = /(^|\s)mai (mare|mic|mica)(\s|$)/.exec(s)
  if (big && !findDim(s)) {
    const m = firstMeasure(w)
    const sign = big[2] === 'mare' ? 1 : -1
    const pct = m && m.unit === '%' ? m.mm : 20
    return { intent: 'design.modify', changes: [{ kind: 'scale', factor: 1 + (sign * pct) / 100 }] }
  }

  // relativ: „mai înalt cu 2 cm”, „mai lată cu 10 mm”, „mai subțire”
  const cmp = /(^|\s)mai (\S+)/.exec(s)
  if (cmp) {
    const hit = COMPARATIVES.find(([re]) => re.test(cmp[2]!))
    if (hit) {
      const m = firstMeasure(w)
      const [, dim, sign] = hit
      if (m?.unit === '%') return { intent: 'design.modify', changes: [{ kind: 'pct', dim, value: sign * m.mm }] }
      return { intent: 'design.modify', changes: [{ kind: 'delta', dim, value: sign * (m?.mm ?? (dim === 'grosime' ? 1 : 10)) }] }
    }
  }

  // absolut: „lățimea 80 mm”, „pereți de 3 mm”, „înălțimea de 5 cm”, „unghiul 70 de grade”, „4 compartimente”
  // pot fi mai multe: „lungime 100 și lățime 60”
  for (const part of s.split(/\s+(?:si|iar)\s+|\s*;\s*/)) {
    const pw = part.split(' ')
    const dim = findDim(part)
    const m = firstMeasure(pw)
    if (dim && m && m.unit !== '%') {
      // „cu 2 cm” fără „mai” = relativ dacă e precedat de „creste/mareste/micsoreaza”
      if (/(creste|mareste|lungeste|inalta)/.test(part)) changes.push({ kind: 'delta', dim, value: m.mm })
      else if (/(scade|micsoreaza|reduce|scurteaza)/.test(part)) changes.push({ kind: 'delta', dim, value: -m.mm })
      else changes.push({ kind: 'set', dim, value: m.mm })
    }
  }
  if (changes.length) return { intent: 'design.modify', changes }
  return undefined
}
