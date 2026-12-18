import { normalize } from '../lib/text'
import { similarity } from './tokens'

/**
 * Găsește elementul care se potrivește cel mai bine cu ce a spus Vic.
 * Întoarce `{ item }` la o potrivire clară, `{ ambiguous }` dacă sunt mai multe la fel de bune, sau nimic.
 */
export function bestMatch<T>(query: string, items: T[], label: (x: T) => string): { item?: T; ambiguous?: T[] } {
  const q = normalize(query)
  if (!q) return {}
  const scored = items
    .map((x) => {
      const l = normalize(label(x))
      let score = similarity(q, l) * 0.7 + similarity(l, q) * 0.3
      if (l === q) score = 2
      else if (l.includes(q) || q.includes(l)) score = Math.max(score, 1.2)
      return { x, score }
    })
    .filter((s) => s.score >= 0.5)
    .sort((a, b) => b.score - a.score)
  if (!scored.length) return {}
  const top = scored[0]!
  const ties = scored.filter((s) => s.score >= top.score - 0.05)
  if (ties.length > 1 && top.score < 2) return { ambiguous: ties.slice(0, 3).map((s) => s.x) }
  return { item: top.x }
}
