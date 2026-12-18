/**
 * Parsare de date/ore în română, pe cuvinte normalizate (fără diacritice).
 * Exemple: „mâine la 5”, „poimâine dimineață”, „vineri”, „peste 2 ore”, „pe 20 decembrie”, „20.12”, „diseară”.
 * Întoarce momentul găsit și ce cuvinte au fost „consumate” (ca să fie scoase din titlul taskului).
 */
export interface DateResult {
  at?: number
  hasTime: boolean
  used: boolean[]
}

const NUM_WORDS: Record<string, number> = {
  un: 1, unu: 1, una: 1, o: 1, doi: 2, doua: 2, trei: 3, patru: 4, cinci: 5, sase: 6, sapte: 7, opt: 8, noua: 9, zece: 10,
  unsprezece: 11, doisprezece: 12, douasprezece: 12, treisprezece: 13, paisprezece: 14, cincisprezece: 15,
  saisprezece: 16, saptesprezece: 17, optsprezece: 18, nouasprezece: 19, douazeci: 20, treizeci: 30,
  patruzeci: 40, cincizeci: 50, saizeci: 60,
}

/** Număr la poziția i (cifre sau cuvinte, inclusiv „douăzeci și cinci”). */
export function readNumber(t: string[], i: number): { value: number; len: number } | undefined {
  const w = t[i]
  if (w === undefined) return
  if (/^\d+$/.test(w)) return { value: Number(w), len: 1 }
  const v = NUM_WORDS[w]
  if (v === undefined) return
  if (v >= 20 && v % 10 === 0 && t[i + 1] === 'si') {
    const u = t[i + 2] !== undefined ? NUM_WORDS[t[i + 2]!] : undefined
    if (u !== undefined && u < 10) return { value: v + u, len: 3 }
  }
  return { value: v, len: 1 }
}

const MONTHS: Record<string, number> = {
  ianuarie: 0, ian: 0, februarie: 1, feb: 1, martie: 2, mar: 2, aprilie: 3, apr: 3, mai: 4, iunie: 5, iun: 5,
  iulie: 6, iul: 6, august: 7, aug: 7, septembrie: 8, sep: 8, sept: 8, octombrie: 9, oct: 9, noiembrie: 10, nov: 10,
  decembrie: 11, dec: 11,
}
const WEEKDAYS: Record<string, number> = {
  duminica: 0, luni: 1, lunea: 1, marti: 2, martea: 2, miercuri: 3, miercurea: 3, joi: 4, joia: 4,
  vineri: 5, vinerea: 5, sambata: 6, sambeta: 6,
}
/** Momentele zilei → ora implicită. */
const PARTS: Record<string, number> = { dimineata: 9, dimineaza: 9, pranz: 13, amiaza: 15, 'dupa-amiaza': 15, seara: 19, noaptea: 22 }

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export function parseDate(t: string[], now: number): DateResult {
  const used = t.map(() => false)
  const mark = (i: number, n: number) => { for (let k = i; k < i + n; k++) used[k] = true }
  const base = new Date(now)
  let dayOffset: number | undefined
  let date: { d: number; m?: number; y?: number } | undefined
  let weekday: number | undefined
  let weekShift = 0
  let time: { h: number; m: number; explicitPm?: boolean; explicitAm?: boolean } | undefined
  let part: number | undefined
  let relative: number | undefined

  for (let i = 0; i < t.length; i++) {
    if (used[i]) continue
    const w = t[i]!
    const next = t[i + 1]

    // azi / mâine / poimâine / diseară
    if (w === 'azi' || w === 'astazi') { dayOffset = 0; mark(i, 1); continue }
    if (w === 'maine') { dayOffset = 1; mark(i, 1); continue }
    if (w === 'poimaine') { dayOffset = 2; mark(i, 1); continue }
    if (w === 'diseara' || w === 'deseara') { dayOffset = 0; part = 19; mark(i, 1); continue }
    if ((w === 'in' || w === 'pe') && next === 'seara' && t[i + 2] === 'asta') { dayOffset = 0; part = 19; mark(i, 3); continue }

    // săptămâna viitoare → lunea viitoare
    if (w === 'saptamana' && next === 'viitoare') {
      const back = i > 0 && t[i - 1] === 'in' ? 1 : 0
      weekday = 1; weekShift = 1; mark(i - back, 2 + back); continue
    }

    // zile ale săptămânii (+ „viitoare”)
    if (WEEKDAYS[w] !== undefined) {
      const back = i > 0 && (t[i - 1] === 'pe' || t[i - 1] === 'de' || t[i - 1] === 'in') ? 1 : 0
      weekday = WEEKDAYS[w]
      let n = 1
      if (next === 'viitoare' || next === 'viitor') { weekShift = 1; n = 2 }
      mark(i - back, n + back); continue
    }

    // momente ale zilei: dimineață, la prânz, seara, după-amiază / după amiază
    if (w === 'dupa' && (next === 'amiaza' || next === 'masa')) { part = 15; mark(i, 2); continue }
    if (PARTS[w] !== undefined) {
      const back = i > 0 && (t[i - 1] === 'la' || t[i - 1] === 'de' || t[i - 1] === 'in') ? 1 : 0
      if (time) {
        // „la 5 dimineața” / „la 8 seara” → corectează AM/PM
        if (PARTS[w]! >= 13) time.explicitPm = true
        else time.explicitAm = true
      } else part = PARTS[w]
      mark(i - back, 1 + back); continue
    }

    // peste / în X minute|ore|zile|săptămâni ; peste o oră ; peste jumătate de oră
    if (w === 'peste' || (w === 'in' && next !== undefined && (readNumber(t, i + 1) || next === 'jumatate'))) {
      let j = i + 1
      let amount: number | undefined
      if (t[j] === 'jumatate') { amount = 0.5; j++ } else if (t[j] === 'un' && t[j + 1] === 'sfert') { amount = 0.25; j += 2 } else {
        const num = readNumber(t, j)
        if (num) { amount = num.value; j += num.len }
      }
      if (t[j] === 'de') j++
      const unit = t[j]
      if (amount !== undefined && unit) {
        let ms: number | undefined
        if (/^minut/.test(unit)) ms = MIN
        else if (/^or(a|e|ei)$/.test(unit)) ms = HOUR
        else if (/^(zi|zile|zilei)$/.test(unit)) ms = DAY
        else if (/^saptaman/.test(unit)) ms = 7 * DAY
        if (ms !== undefined) {
          let total = amount * ms
          let k = j + 1
          if (t[k] === 'si' && t[k + 1] === 'jumatate') { total += 0.5 * ms; k += 2 }
          relative = total
          mark(i, k - i); continue
        }
      }
    }

    // date: „20.12”, „20/12/2027”, „2027-12-20”
    let m = w.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?$/)
    if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) {
      const back = i > 0 && t[i - 1] === 'pe' ? 1 : 0
      date = { d: Number(m[1]), m: Number(m[2]) - 1, y: m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : undefined }
      mark(i - back, 1 + back); continue
    }

    // ore: „la 5”, „la ora 17”, „la 17:30”, „ora 5 și jumătate”, „la 5 30”, „la 5 fără un sfert”
    if (w === 'la' || w === 'ora' || w === 'pe') {
      let j = i + 1
      if (w === 'la' && t[j] === 'ora') j++
      m = t[j]?.match(/^(\d{1,2})[:.h](\d{2})$/) ?? null
      if (m && w !== 'pe') {
        time = { h: Number(m[1]), m: Number(m[2]) }
        mark(i, j - i + 1); continue
      }
      const num = readNumber(t, j)
      if (num && w !== 'pe' && num.value <= 24 && t[j] !== 'o') {
        let mins = 0
        let k = j + num.len
        if (t[k] === 'si' && t[k + 1] === 'jumatate') { mins = 30; k += 2 } else if (t[k] === 'si' && t[k + 1] === 'un' && t[k + 2] === 'sfert') { mins = 15; k += 3 } else if (t[k] === 'fara' && t[k + 1] === 'un' && t[k + 2] === 'sfert') { mins = -15; k += 3 } else if (t[k] === 'si' && readNumber(t, k + 1)) { const n2 = readNumber(t, k + 1)!; mins = n2.value; k += 1 + n2.len; if (t[k] === 'minute') k++ } else if (t[k] && /^\d{2}$/.test(t[k]!)) { mins = Number(t[k]); k++ }
        // „la 5 zile”, „la 3 proiecte” → nu e oră
        if (!t[k] || !/^(minut|zi|zile|ore|luni|saptaman|persoane|bucati)/.test(t[k]!)) {
          let h = num.value
          if (mins < 0) { h -= 1; mins += 60 }
          time = { h, m: mins }
          mark(i, k - i); continue
        }
      }
      // „pe 20 decembrie”, „pe 20”
      if (w === 'pe' && num && num.value >= 1 && num.value <= 31) {
        const mon = t[j + num.len] !== undefined ? MONTHS[t[j + num.len]!] : undefined
        if (mon !== undefined) { date = { d: num.value, m: mon }; mark(i, num.len + 2); continue }
        date = { d: num.value }; mark(i, num.len + 1); continue
      }
    }

    // „20 decembrie” fără „pe”
    const num = readNumber(t, i)
    if (num && /^\d+$/.test(w) && num.value <= 31) {
      const mon = t[i + 1] !== undefined ? MONTHS[t[i + 1]!] : undefined
      if (mon !== undefined) { date = { d: num.value, m: mon }; mark(i, 2); continue }
    }
  }

  // nimic găsit
  if (dayOffset === undefined && !date && weekday === undefined && !time && part === undefined && relative === undefined) {
    return { hasTime: false, used }
  }

  if (relative !== undefined) {
    return { at: now + relative, hasTime: relative < DAY, used }
  }

  // ziua
  const d = new Date(base)
  d.setHours(0, 0, 0, 0)
  let explicitDay = false
  if (date) {
    explicitDay = true
    if (date.m === undefined) {
      d.setDate(date.d)
      if (d.getTime() < new Date(base).setHours(0, 0, 0, 0)) d.setMonth(d.getMonth() + 1, date.d)
    } else {
      d.setFullYear(date.y ?? d.getFullYear(), date.m, date.d)
      if (!date.y && d.getTime() < new Date(base).setHours(0, 0, 0, 0)) d.setFullYear(d.getFullYear() + 1)
    }
  } else if (weekday !== undefined) {
    explicitDay = true
    let diff = (weekday - d.getDay() + 7) % 7
    if (diff === 0) diff = 7 // „vineri” spus vinerea = vinerea viitoare
    if (weekShift && weekday === 1 && diff <= 7) { /* săptămâna viitoare = lunea următoare */ } else if (weekShift && diff < 7) diff += 7
    d.setDate(d.getDate() + diff)
  } else if (dayOffset !== undefined) {
    explicitDay = true
    d.setDate(d.getDate() + dayOffset)
  }

  // ora
  let hasTime = false
  if (time) {
    hasTime = true
    let h = time.h
    if (time.explicitPm && h < 12) h += 12
    else if (!time.explicitAm && part !== undefined) {
      if (part >= 13 && h < 12) h += 12
    } else if (!time.explicitAm && h >= 1 && h <= 7) h += 12 // „la 5” → 17:00
    d.setHours(h, time.m, 0, 0)
    // doar ora, fără zi: dacă a trecut azi → mâine (sau după-amiază dacă se poate)
    if (!explicitDay && d.getTime() <= now) {
      if (h < 12 && !time.explicitAm && d.getTime() + 12 * HOUR > now) d.setHours(h + 12)
      else d.setDate(d.getDate() + 1)
    }
  } else if (part !== undefined) {
    hasTime = true
    d.setHours(part, 0, 0, 0)
    if (!explicitDay && d.getTime() <= now) d.setDate(d.getDate() + 1)
  }

  return { at: d.getTime(), hasTime, used }
}
