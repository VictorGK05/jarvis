import type { Note } from '../models'
import { normalize } from '../../lib/text'

/** Fixate primele, apoi cele modificate recent. */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
}

/** Caută în titlu, conținut și etichete; ignoră diacriticele; toate cuvintele trebuie să apară. */
export function searchNotes(notes: Note[], query: string): Note[] {
  const words = normalize(query).split(' ').filter(Boolean)
  if (!words.length) return notes
  return notes.filter((n) => {
    const hay = normalize(`${n.title} ${n.body} ${n.tags.join(' ')}`)
    return words.every((w) => hay.includes(w))
  })
}

/** Toate etichetele, cu numărul de notițe, cele mai folosite primele. */
export function allTags(notes: Note[]): { tag: string; count: number }[] {
  const m = new Map<string, number>()
  for (const n of notes) for (const t of n.tags) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ro'))
}

/** „Idei, roblox ,#Kuma” → ['idei', 'roblox', 'kuma'] (fără duplicate). */
export function parseTags(input: string): string[] {
  const out: string[] = []
  for (const t of input.split(/[,\s]+/)) {
    const c = t.replace(/^#/, '').trim().toLowerCase()
    if (c && !out.includes(c)) out.push(c)
  }
  return out
}
