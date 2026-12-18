import { normalize } from '../lib/text'
import { levenshtein, tolerance } from '../brain/tokens'
import { TEMPLATES, type Template } from './templates'

/**
 * Alege șablonul după descrierea lui Vic („un suport de telefon pentru birou”).
 * Întoarce cel mai bun șablon sau nimic + cele mai apropiate sugestii.
 */
export function matchTemplate(query: string): { template?: Template; suggestions: Template[] } {
  const words = normalize(query).split(/\s+/).filter((w) => w.length > 0)
  const scored = TEMPLATES.map((t) => {
    let score = 0
    for (const k of t.keywords) {
      if (k.includes(' ')) { if (normalize(query).includes(k)) score = Math.max(score, 2); continue }
      for (const w of words) {
        if (w === k) score = Math.max(score, 2)
        else if (k.length > 3 && w.length > 3 && levenshtein(w, k) <= tolerance(k.length)) score = Math.max(score, 1.5)
        else if (k.length > 3 && w.startsWith(k.slice(0, Math.max(4, k.length - 2)))) score = Math.max(score, 1.2)
      }
    }
    return { t, score }
  }).sort((a, b) => b.score - a.score)
  const best = scored[0]!
  if (best.score >= 1.2) return { template: best.t, suggestions: [] }
  return { suggestions: scored.slice(0, 3).map((s) => s.t) }
}
