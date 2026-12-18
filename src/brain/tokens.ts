import { normalize } from '../lib/text'

/**
 * Text → cuvinte. Păstrăm forma originală (pt. titluri) și forma normalizată (fără diacritice, litere mici,
 * corectată fuzzy) pentru recunoașterea comenzilor. Cele două liste sunt aliniate index cu index.
 */
export interface Tokens {
  orig: string[]
  norm: string[]
}

/** Cuvinte-cheie cunoscute: un cuvânt scris greșit (distanță mică) e corectat spre ele. */
const VOCAB = [
  // verbe de comandă
  'adauga', 'adaugi', 'sterge', 'stergi', 'bifeaza', 'bifez', 'noteaza', 'scrie', 'retine', 'porneste', 'incepe',
  'opreste', 'anuleaza', 'deschide', 'arata', 'creeaza', 'aminteste', 'marcheaza', 'finalizeaza', 'elimina', 'terminat',
  // substantive
  'task', 'taskul', 'taskuri', 'taskurile', 'sarcina', 'sarcina', 'notita', 'notite', 'notitele', 'notiță',
  'proiect', 'proiectul', 'proiectele', 'proiectului', 'obicei', 'obiceiul', 'obiceiuri', 'obiceiurile',
  'focus', 'focusul', 'pomodoro', 'briefing', 'raportul', 'vremea', 'vreme', 'ploua', 'ploaie', 'ninge', 'zapada',
  'temperatura', 'grade', 'umbrela', 'prognoza', 'setari', 'setarile', 'dispozitive', 'dispozitivele', 'cautare',
  'design', 'model', 'lista', 'listă', 'agenda', 'prioritate', 'urgent', 'important',
  // timp
  'astazi', 'maine', 'poimaine', 'dimineata', 'diseara', 'seara', 'noaptea', 'pranz', 'amiaza', 'saptamana',
  'saptamani', 'viitoare', 'minute', 'minut', 'ore', 'zile', 'luni', 'marti', 'miercuri', 'joi', 'vineri',
  'sambata', 'duminica', 'ianuarie', 'februarie', 'martie', 'aprilie', 'iunie', 'iulie', 'august', 'septembrie',
  'octombrie', 'noiembrie', 'decembrie', 'jumatate', 'sfert', 'peste',
  // cuvinte frecvente care NU trebuie „corectate”
  'minte', 'mere', 'banca', 'mama', 'tata', 'sport', 'cumpara', 'suna', 'lapte', 'paine', 'ziua', 'zilei',
]
const VOCAB_SET = new Set(VOCAB)

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]!
    dp[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]!
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return dp[b.length]!
}

/** Toleranță: cuvinte scurte trebuie să fie exacte; 4-6 litere: 1 greșeală; 7+: 2. */
export function tolerance(len: number): number {
  return len < 4 ? 0 : len < 7 ? 1 : 2
}

export function correctWord(w: string): string {
  if (VOCAB_SET.has(w) || /\d/.test(w)) return w
  const tol = tolerance(w.length)
  if (!tol) return w
  let best = w
  let bestD = tol + 1
  for (const v of VOCAB) {
    if (v[0] !== w[0] || Math.abs(v.length - w.length) > tol) continue
    const d = levenshtein(w, v)
    if (d < bestD) { best = v; bestD = d }
  }
  return best
}

export function tokenize(text: string): Tokens {
  const orig: string[] = []
  const norm: string[] = []
  // virgule/semne de punctuație separă cuvintele; ':' păstrat ca token (separă proiect de titlu)
  const cleaned = text.replace(/(?<!\d)([:;])|([:;])(?!\d)/g, ' $1$2 ').replace(/[,!?„”"«»()]/g, ' ')
  for (const raw of cleaned.split(/\s+/)) {
    const o = raw.replace(/^[.\-–—]+|[.\-–—]+$/g, '')
    if (!o) continue
    const n = normalize(o)
    orig.push(o)
    norm.push(correctWord(n))
  }
  return { orig, norm }
}

/** Similaritate fuzzy între două texte (0..1), pe cuvinte. */
export function similarity(a: string, b: string): number {
  const wa = normalize(a).split(' ').filter(Boolean)
  const wb = normalize(b).split(' ').filter(Boolean)
  if (!wa.length || !wb.length) return 0
  let hit = 0
  for (const x of wa) {
    if (wb.some((y) => y === x || (x.length >= 4 && levenshtein(x, y) <= tolerance(x.length)) || (x.length >= 4 && y.startsWith(x)))) hit++
  }
  return hit / Math.max(wa.length, 1)
}
