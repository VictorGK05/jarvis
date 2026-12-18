import { matchTemplate } from '../design/match'
import { parseDesign } from './designParse'
import { parseDate } from './dates'
import { readNumber } from './dates'
import { similarity, tokenize, type Tokens } from './tokens'
import { normalize } from '../lib/text'
import type { Command, ModuleTarget, ParseContext } from './types'
import type { Priority } from '../data/models'

/**
 * „Creierul”: text (scris sau dictat) → comandă. Fără AI: reguli pe cuvinte-cheie, pe text normalizat
 * (fără diacritice) și corectat fuzzy. Regulile sunt încercate în ordine; prima care se potrivește câștigă.
 */

/** Exemple pentru sugestii când nu înțelegem (și pt. ajutor). */
export const EXAMPLES = [
  'adaugă task cumpără filament mâine la 5',
  'ce am azi',
  'bifează cumpără filament',
  'șterge taskul cumpără filament',
  'notează idee pentru Roblox',
  'adaugă la proiectul Kuma: comandă cutii',
  'ce mai am de făcut la Kuma',
  'cum e vremea',
  'va ploua mâine',
  'bifează obiceiul sport',
  'pornește focus 25 minute',
  'briefing',
  'deschide notițele',
  'anulează',
] as const

const MODULE_WORDS: [RegExp, ModuleTarget][] = [
  [/^(acasa|inceput|ecranul principal)$/, 'home'],
  [/^(taskuri(le)?|task(ul)?|sarcini(le)?|lista|agenda)$/, 'tasks'],
  [/^(notite(le)?|notita|notitele mele)$/, 'notes'],
  [/^(proiecte(le)?|proiect(ul)?)$/, 'projects'],
  [/^(obiceiuri(le)?|obicei(ul)?|habit(s|uri|urile)?)$/, 'habits'],
  [/^(focus(ul)?|pomodoro|timer(ul)?)$/, 'focus'],
  [/^(vreme(a)?|prognoza)$/, 'weather'],
  [/^(design(ul)?( 3d)?|3d|modele(le)?( 3d)?)$/, 'design'],
  [/^(cautare(a)?)$/, 'search'],
  [/^(dispozitive(le)?)$/, 'devices'],
  [/^(setari(le)?|optiuni(le)?)$/, 'settings'],
]

/** Elimină politețuri și adresări: „Jarvis, te rog…”. */
function stripFiller(t: Tokens): Tokens {
  const keep = t.norm.map(() => true)
  const n = t.norm
  for (let i = 0; i < n.length; i++) {
    if ((n[i] === 'te' || n[i] === 'va') && n[i + 1] === 'rog') { keep[i] = keep[i + 1] = false; if (n[i + 2] === 'frumos') keep[i + 2] = false }
    if (n[i] === 'please' || n[i] === 'pls') keep[i] = false
  }
  // „jarvis”, „hei jarvis” la început; „domnule”/„jarvis” la final
  let s = 0
  while (s < n.length && /^(hei|hey|ok|okay|jarvis|bun|deci)$/.test(n[s]!) && (n[s] === 'jarvis' || n[s + 1] === 'jarvis')) { keep[s] = false; s++ }
  if (n.at(-1) === 'jarvis') keep[n.length - 1] = false
  // „poți să…”, „vreau să…”, „aș vrea să…” la început (nu și „vreau să fac un design”)
  const j = keep.indexOf(true)
  if (/^(poti|poate|ai putea)$/.test(n[j] ?? '') && n[j + 1] === 'sa') { keep[j] = keep[j + 1] = false }
  return { orig: t.orig.filter((_, i) => keep[i]), norm: n.filter((_, i) => keep[i]) }
}

const cap = (s: string) => (s ? s[0]!.toLocaleUpperCase('ro') + s.slice(1) : s)

/** Textul original de la cuvântul `from`, fără cuvintele marcate în `skip`. */
function textFrom(t: Tokens, from: number, skip?: boolean[], to = t.orig.length): string {
  return t.orig.slice(from, to).filter((_, k) => !skip?.[from + k]).join(' ').replace(/ :/g, ':').replace(/^[:\s]+|[:\s]+$/g, '').trim()
}

/** Câte cuvinte consumă un prefix regex aplicat pe textul normalizat (potrivire doar pe cuvinte întregi). */
function prefix(t: Tokens, re: RegExp, from = 0): number | undefined {
  const s = t.norm.slice(from).join(' ')
  // potrivirea trebuie să se termine la final de cuvânt (altfel „cu” ar prinde începutul lui „culori”)
  const m = s.match(new RegExp(re.source + '(?=\\s|$)', re.flags))
  if (!m || m.index !== 0) return undefined
  const matched = m[0].trim()
  if (!matched) return 0
  if (s.length > matched.length && s[matched.length] !== ' ') return undefined
  return matched.split(' ').length
}

/** Caută un proiect cunoscut la începutul cuvintelor de la `from`. Întoarce numele și câte cuvinte ocupă. */
function matchProject(t: Tokens, from: number, projects: string[] = []): { name: string; len: number } | undefined {
  let best: { name: string; len: number; score: number } | undefined
  for (const p of projects) {
    const pw = normalize(p).replace(/[()]/g, '').split(' ').filter(Boolean)
    // potrivire pe primele 1..n cuvinte ale numelui (poți spune doar „Shrink Ray”)
    for (let len = Math.min(pw.length, t.norm.length - from); len >= 1; len--) {
      const said = t.norm.slice(from, from + len)
      if (said.every((w, k) => w === pw[k] || (w.length >= 4 && pw[k]!.startsWith(w.slice(0, -1))))) {
        const score = len / pw.length + len
        if (!best || score > best.score) best = { name: p, len, score }
        break
      }
    }
  }
  return best && { name: best.name, len: best.len }
}

/** Găsește „(la|pentru|în) (proiectul) X” la sfârșit, unde X e un proiect cunoscut. */
function trailingProject(t: Tokens, projects: string[] = []): { name: string; start: number } | undefined {
  for (let i = 1; i < t.norm.length; i++) {
    if (!/^(la|pentru|in|pe|din)$/.test(t.norm[i]!)) continue
    let j = i + 1
    const explicit = /^proiect(ul)?$/.test(t.norm[j] ?? '')
    if (explicit) j++
    const m = matchProject(t, j, projects)
    if (m && j + m.len === t.norm.length) return { name: m.name, start: i }
    if (explicit && j < t.norm.length && !m) return { name: textFrom(t, j), start: i }
  }
  return undefined
}

function priorityOf(t: Tokens, skip: boolean[]): Priority | undefined {
  let p: Priority | undefined
  t.norm.forEach((w, i) => {
    if (/^(urgent|important|urgenta|importanta)$/.test(w)) { p = 1; skip[i] = true }
    if (w === 'prioritate' && t.norm[i + 1]) {
      const v = t.norm[i + 1]!
      if (/^(mare|maxima|ridicata|inalta)$/.test(v)) p = 1
      else if (/^(medie|normala)$/.test(v)) p = 2
      else if (/^(mica|scazuta|minima)$/.test(v)) p = 3
      if (p) { skip[i] = skip[i + 1] = true; if (i > 0 && t.norm[i - 1] === 'cu') skip[i - 1] = true }
    }
  })
  return p
}

/** Curăță titlul: scoate „să” de la început și pune majusculă. */
function cleanTitle(s: string): string {
  return cap(s.replace(/^(s[aă]|ca s[aă]|că)\s+/i, '').trim())
}

function dayFromTokens(t: Tokens, now: number): number {
  const r = parseDate(t.norm, now)
  if (r.at === undefined) return 0
  const a = new Date(r.at); a.setHours(0, 0, 0, 0)
  const b = new Date(now); b.setHours(0, 0, 0, 0)
  return Math.round((a.getTime() - b.getTime()) / 86400000)
}

/** „vreau să fac un design 3D pentru un suport de telefon” → „suport de telefon” */
export function designQuery(s: string): string {
  return s
    .replace(/^(vreau|as vrea|hai|am nevoie|imi trebuie|fa-mi|fa|creeaza|proiecteaza|modeleaza)( sa| de)?( (fac|facem|printez|printam|imprim|modelez|proiectez|creez))?( si)?\s*/, '')
    .replace(/(^|\s)(un|o) (design|model|proiect)( 3d)?\s*(:|nou)?\s*/, ' ')
    .replace(/(^|\s)(design|model)( 3d)?(\s|$)/, ' ')
    .replace(/(^|\s)3d(\s|$)/, ' ')
    .replace(/^\s*(proiect\s*:?|:)\s*/, '')
    .replace(/^\s*(pentru|de|cu)\s+/, '')
    .replace(/^\s*(un|o|niste)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parse(text: string, ctx: ParseContext): Command {
  const t = stripFiller(tokenize(text))
  const n = t.norm
  const s = n.join(' ')
  const { now, projects } = ctx
  if (!s) return { intent: 'unknown', suggestions: suggest(text) }

  // ── anulează ─────────────────────────────────────────────
  if (/^(anuleaza|undo|revino|da inapoi|nu am gresit|am gresit|greseala|anuleaza ultima( actiune| comanda)?|nu e bine|las-o balta)$/.test(s))
    return { intent: 'undo' }

  // ── design 3D: modificări / material / info / export ─────
  const dc = parseDesign(text)
  if (dc) return dc

  // ── focus ────────────────────────────────────────────────
  if (/^(opreste|stop|termina|incheie|gata cu|anuleaza|pune pauza la|inchide)( te rog)?( sesiunea de)? (focus(ul)?|pomodoro|timer(ul)?|concentrare(a)?)$/.test(s) || s === 'stop focus')
    return { intent: 'focus.stop' }
  if (/(^|\s)(focus|pomodoro|concentrare)(\s|$)/.test(s) && /^(porneste|incepe|start|activeaza|da-mi|fa|hai|vreau|un|o|sesiune|focus|pomodoro|mod)/.test(s)) {
    let minutes = 25
    let task: string | undefined
    n.forEach((w, i) => {
      const num = readNumber(n, i)
      if (num && /^minut/.test(n[i + num.len] ?? '') ) minutes = num.value
      if (num && n[i + num.len] === 'de' && /^minut/.test(n[i + num.len + 1] ?? '')) minutes = num.value
      if (w === 'o' && n[i + 1] === 'ora') minutes = 60
      if (w === 'jumatate' && n[i + 1] === 'de' && n[i + 2] === 'ora') minutes = 30
    })
    const ti = n.findIndex((w, i) => (w === 'pe' || w === 'pentru' || w === 'la') && i > 0 && /^(task(ul)?|sarcina)$/.test(n[i + 1] ?? ''))
    if (ti >= 0) task = textFrom(t, ti + 2)
    else {
      const pi = n.findIndex((w, i) => i > 0 && (w === 'pentru' || w === 'pe') && !/^minut|^\d/.test(n[i + 1] ?? ''))
      if (pi >= 0) task = textFrom(t, pi + 1)
    }
    return { intent: 'focus.start', minutes: Math.min(Math.max(minutes, 1), 180), task: task || undefined }
  }

  // ── obiceiuri ────────────────────────────────────────────
  let k = prefix(t, /^(bifeaza|marcheaza|bifez|am facut|am terminat|completeaza)( si)?( azi)? (obiceiul|habitul|obicei(ul)? de)/)
  if (k !== undefined) return { intent: 'habit.check', query: textFrom(t, k).replace(/ (azi|astazi)$/i, '') }

  // ── proiecte ─────────────────────────────────────────────
  k = prefix(t, /^(creeaza|fa|adauga|deschide|porneste|incepe)( un| o)? proiect( nou)?( numit| cu numele| denumit)?/)
  if (k !== undefined && k < n.length) return { intent: 'project.create', name: cap(textFrom(t, k)) }

  k = prefix(t, /^(adauga|adaugi|pune|baga|scrie)( un| o)?( task| sarcina| taskul)?( nou| noua)? (la|in|pe|pentru) proiect(ul)?/)
  if (k !== undefined) {
    const m = matchProject(t, k, projects)
    let projEnd: number
    let project: string
    const colon = t.orig.indexOf(':', k)
    if (colon > k) { project = m && m.len === colon - k ? m.name : textFrom(t, k, undefined, colon); projEnd = colon + 1 } else if (m) { project = m.name; projEnd = k + m.len } else { project = t.orig[k] ?? ''; projEnd = k + 1 }
    const rest: Tokens = { orig: t.orig.slice(projEnd), norm: n.slice(projEnd) }
    const d = parseDate(rest.norm, now)
    return { intent: 'project.addTask', project, title: cleanTitle(textFrom(rest, 0, d.used)), dueAt: d.at, hasTime: d.hasTime }
  }

  k = prefix(t, /^(ce (mai )?(am|e|este|ramas|ramane|mai e|mai ramane)( de facut| de lucru)?|ce taskuri (mai )?am|status(ul)?|stadiul|cum (sta|stau|merge|merg)( cu)?|progres(ul)?)( la| pe| in| pentru| cu)?( proiect(ul)?)?/)
  if (k !== undefined && k < n.length) {
    const m = matchProject(t, k, projects)
    const isProjectWord = /proiect/.test(s)
    const isDay = dayFromTokens({ orig: t.orig.slice(k), norm: n.slice(k) }, now) !== 0 || /^(azi|astazi)$/.test(n[k]!)
    if ((m || isProjectWord) && !isDay) return { intent: 'project.status', project: m?.name ?? textFrom(t, k) }
  }

  // ── listă taskuri ────────────────────────────────────────
  if (/^(ce (mai )?(am|avem)( de facut)?|ce (taskuri|sarcini) (mai )?am|ce e pe (lista|agenda)|ce am pe (lista|agenda)|lista( de taskuri)?|taskuri(le)?( de)?|program(ul)?( meu)?|agenda( mea)?)( pentru| pe)?( azi| astazi| maine| poimaine| (in )?saptamana (asta|aceasta|viitoare)| weekend(ul)?( asta)?| luni| marti| miercuri| joi| vineri| sambata| duminica)?$/.test(s)) {
    if (/saptamana|weekend/.test(s)) return { intent: 'task.list', range: 'saptamana' }
    const day = dayFromTokens(t, now)
    if (/(azi|astazi)$/.test(s) || day === 0) return { intent: 'task.list', range: /lista|taskuri/.test(s) && !/(azi|astazi)$/.test(s) ? 'toate' : 'azi' }
    if (day === 1) return { intent: 'task.list', range: 'maine' }
    return { intent: 'task.list', range: 'azi', day }
  }

  // ── vreme ────────────────────────────────────────────────
  if (/(^|\s)(vreme(a)?|ploua|ploaie|ploi|ninge|zapada|ninsoare|grade|temperatura|frig|cald|caldura|umbrela|soare|insorit|prognoza|meteo|innorat)(\s|$|\?)/.test(s) && !/^(adauga|noteaza|scrie|pune|aminteste)/.test(s)
    // „temperatura duzei / la ce temperatură printez PLA” = întrebare de printare 3D, nu vreme
    && !/(^|\s)(filament(ul)?|pla|petg|abs|asa|tpu|duza|duzei|patul(ui)?|print(ez|are|ul)?|imprimant\w*|usuc)(\s|$|\?)/.test(s)) {
    const topic = /ploua|ploaie|ploi|umbrela/.test(s) ? 'ploaie' : /ninge|zapada|ninsoare/.test(s) ? 'zapada' : /grade|temperatura|frig|cald/.test(s) ? 'temperatura' : 'general'
    return { intent: 'weather', day: Math.max(0, Math.min(6, dayFromTokens(t, now))), topic }
  }

  // ── briefing ─────────────────────────────────────────────
  if (/^(briefing(ul)?|brief|raport(ul)?( zilei| de azi)?|rezumat(ul)?( zilei)?|ce e nou|ce mai e nou|situatia|update|da-mi briefingul|fa-mi briefingul|(fa|da)(-mi)? (un )?(briefing|rezumat|raport)( zilei)?)$/.test(s))
    return { intent: 'briefing' }

  // ── backup ───────────────────────────────────────────────
  if (/^((fa|fa-mi|creeaza|salveaza|exporta|da-mi)( un| o)? (backup|copie de siguranta|salvare)( (la|cu|pentru) date(le)?)?|backup( acum)?|exporta( toate)? datele|salveaza( toate)? datele)$/.test(s))
    return { intent: 'backup' }

  // ── continuă de unde am rămas ────────────────────────────
  if (/^(unde (am|ramasesem|am ramas)( ramas)?|continua|continuam|reia|reluam|la ce (lucram|am lucrat|ramasesem)|(hai sa )?continuam( de unde am ramas)?|continua de unde am ramas|de unde am ramas|ce faceam)( de unde am ramas)?$/.test(s))
    return { intent: 'resume' }

  // ── căutare ──────────────────────────────────────────────
  k = prefix(t, /^(cauta|cauta-mi|gaseste|gaseste-mi|search|unde (am|ai) (scris|scrie|notat|noteaza|pus)|unde (e|este|sunt)|ce am (scris|scrie|notat|noteaza))( (ceva )?(despre|dupa|pe|de))?/)
  if (k !== undefined && k < n.length) return { intent: 'search', query: textFrom(t, k).replace(/^(despre|dupa|cuvantul)\s+/i, '') }

  // ── navigare ─────────────────────────────────────────────
  k = prefix(t, /^(deschide|arata(-mi)?|du-ma la|du-ma in|mergi la|afiseaza|vreau sa vad|vezi|treci la|go to)/)
  if (k !== undefined) {
    const target = n.slice(k).join(' ').replace(/^(la |in |pe )?(pagina |modulul |sectiunea )?(de |cu )?/, '')
    for (const [re, mod] of MODULE_WORDS) if (re.test(target)) return { intent: 'nav.open', module: mod }
  }

  // ── design 3D ────────────────────────────────────────────
  {
    const wants = /^(vreau|as vrea|hai|fa|fa-mi|creeaza|proiecteaza|modeleaza|design|model|am nevoie|imi trebuie|un|o)/.test(s)
    const says3d = /(^|\s)(3d|design|proiectez|modelez|printez|printam|imprim|printa)/.test(s)
    if (wants && (says3d || (/(^|\s)(fac|facem|fa-mi|creeaza|proiect)/.test(s) && matchTemplate(s).template))) {
      const q = designQuery(normalize(text).replace(/[:,.!?]/g, ' ').replace(/\s+/g, ' ').trim())
      return { intent: 'design.new', query: q || s }
    }
  }

  // ── ștergere ─────────────────────────────────────────────
  k = prefix(t, /^(sterge|stergi|elimina|scoate|arunca)( de pe lista| din lista)?( taskul| task(ul)?| sarcina| sarcina| itemul)?/)
  if (k !== undefined && k < n.length) {
    const q = textFrom(t, k).replace(/\s+(de pe|din) list[aă]$/i, '')
    return { intent: 'task.delete', query: q }
  }

  // ── bifare ───────────────────────────────────────────────
  k = prefix(t, /^(bifeaza|bifez|marcheaza( ca)?( facut| gata| terminat)?|finalizeaza|am terminat( cu)?|am facut|gata cu|am rezolvat|terminat|completeaza|rezolvat)( taskul| task(ul)?| sarcina)?/)
  if (k !== undefined && k < n.length) return { intent: 'task.complete', query: textFrom(t, k).replace(/\s+ca (f[aă]cut|gata|terminat)$/i, '') }

  // ── notițe ───────────────────────────────────────────────
  k = prefix(t, /^(noteaza(-ti)?|noteaza ca|retine|tine minte|scrie|scrie-ti|ia notita|ia nota|fa o notita|fa-ti o notita|salveaza( o)? notita|adauga( o)? notita|notita( noua)?)( o notita| notita| intr-o notita)?( ca| despre| cu)?/)
  if (k !== undefined && k < n.length && !/^(task|sarcina)/.test(n[k] ?? '')) {
    const tp = trailingProject({ orig: t.orig.slice(k), norm: n.slice(k) }, projects)
    const text = tp ? textFrom(t, k, undefined, k + tp.start) : textFrom(t, k)
    return { intent: 'note.add', text: cap(text), project: tp?.name }
  }

  // ── adăugare task ────────────────────────────────────────
  k = prefix(t, /^((adauga|adaugi|adaug|pune|baga|creeaza|fa|scrie)( un| o)?( task(ul)?| sarcina| sarcina| item| reminder| memento)?( nou| noua)?( pe lista| in lista| la lista| pe agenda| in agenda| pe lista mea)?|pune pe lista|aminteste(-mi)?|aminteste-mi|adu-mi aminte|nu uita|trebuie|reminder|memento|task( nou)?)( sa| ca| de)?/)
  if (k !== undefined && k < n.length) {
    const rest: Tokens = { orig: t.orig.slice(k), norm: n.slice(k) }
    const d = parseDate(rest.norm, now)
    const skip = [...d.used]
    const priority = priorityOf(rest, skip)
    const restNoDate: Tokens = { orig: rest.orig.filter((_, i) => !skip[i]), norm: rest.norm.filter((_, i) => !skip[i]) }
    const tp = trailingProject(restNoDate, projects)
    const title = cleanTitle(tp ? textFrom(restNoDate, 0, undefined, tp.start) : textFrom(restNoDate, 0))
    if (title) return { intent: 'task.add', title, dueAt: d.at, hasTime: d.hasTime, priority, project: tp?.name }
  }

  // ── conversație ──────────────────────────────────────────
  if (/^(salut|salutare|buna|buna ziua|buna seara|buna dimineata|neata|hei|hey|hello|hi|ceau|servus|noroc|yo)( jarvis)?$/.test(s)) return { intent: 'smalltalk', kind: 'salut' }
  if (/^(multumesc|multumim|mersi|merci|ms|mulțumesc|thanks|thank you|mersi mult|multumesc frumos|super|perfect|bravo)( mult| frumos)?( jarvis)?$/.test(s)) return { intent: 'smalltalk', kind: 'multumesc' }
  if (/^(cine esti|ce esti|cum te cheama|ce poti fi)( tu)?$/.test(s)) return { intent: 'smalltalk', kind: 'cine' }
  if (/^(ce faci|ce mai faci|cum esti|cum te simti|cum merge|ce mai zici)( jarvis)?$/.test(s)) return { intent: 'smalltalk', kind: 'ce_faci' }
  if (/(^|\s)(gluma|glume|banc(ul)?|ceva amuzant|fa-ma sa rad)(\s|$|\?|!)/.test(s)) return { intent: 'smalltalk', kind: 'gluma' }
  if (/^(cat e ora|ce ora e|cat este ceasul|ora exacta)$/.test(s)) return { intent: 'smalltalk', kind: 'ora' }
  if (/^(ce zi e (azi|astazi)|ce data e (azi|astazi)?|in ce data suntem|ce zi suntem)$/.test(s)) return { intent: 'smalltalk', kind: 'data' }
  if (/^(ajutor|help|comenzi|ce stii( sa faci)?|ce poti( sa)?( face)?|ce comenzi (ai|stii|exista)|cum te folosesc)$/.test(s)) return { intent: 'help' }

  return { intent: 'unknown', suggestions: suggest(text) }
}

/** Cele mai apropiate 3 exemple de comenzi. */
export function suggest(text: string): string[] {
  return [...EXAMPLES]
    .map((e) => ({ e, score: similarity(text, e) + similarity(e, text) * 0.5 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.e)
}
