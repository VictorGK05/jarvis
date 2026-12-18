import type { Design3D, Habit, Note, Project, Task } from '../models'
import { normalize } from '../../lib/text'
import { levenshtein, tolerance } from '../../brain/tokens'

export type ResultKind = 'task' | 'note' | 'project' | 'habit' | 'design'

export interface SearchResult {
  kind: ResultKind
  id: string
  title: string
  /** fragment din conținut în jurul potrivirii */
  snippet?: string
  /** rută de deschis */
  path: string
  score: number
  done?: boolean
}

export interface SearchData { tasks: Task[]; notes: Note[]; projects: Project[]; habits: Habit[]; designs: Design3D[] }

/** Cât de bine se potrivește un cuvânt căutat cu un text (0 = deloc). */
function wordScore(q: string, words: string[], hay: string): number {
  if (words.includes(q)) return 3
  if (words.some((w) => w.startsWith(q))) return 2
  if (hay.includes(q)) return 1.5
  const tol = tolerance(q.length)
  if (tol && words.some((w) => Math.abs(w.length - q.length) <= tol && levenshtein(w, q) <= tol)) return 1
  return 0
}

/** Scor pt. un element: toate cuvintele trebuie găsite (în titlu sau corp); titlul contează dublu. */
function score(query: string[], title: string, body: string): number {
  const t = normalize(title)
  const b = normalize(body)
  const tw = t.split(/[^a-z0-9]+/).filter(Boolean)
  const bw = b.split(/[^a-z0-9]+/).filter(Boolean)
  let total = 0
  for (const q of query) {
    const s = Math.max(wordScore(q, tw, t) * 2, wordScore(q, bw, b))
    if (!s) return 0
    total += s
  }
  if (t === query.join(' ')) total += 5
  return total
}

/** Fragment de ~90 de caractere în jurul primei potriviri. */
export function snippet(text: string, query: string[]): string | undefined {
  const flat = text.replace(/[#*_`>\[\]()]/g, '').replace(/\s+/g, ' ').trim()
  if (!flat) return
  const n = normalize(flat)
  const i = query.map((q) => n.indexOf(q)).filter((x) => x >= 0).sort((a, b) => a - b)[0]
  if (i === undefined) return flat.length > 90 ? `${flat.slice(0, 90)}…` : flat
  const start = Math.max(0, i - 30)
  const end = Math.min(flat.length, i + 60)
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`
}

/** Căutare în toate modulele; ignoră diacriticele, tolerează greșeli mici. */
export function searchAll(data: SearchData, query: string, limit = 50): SearchResult[] {
  const q = normalize(query).split(/\s+/).filter((w) => w.length > 0)
  if (!q.length) return []
  const out: SearchResult[] = []
  const add = (r: Omit<SearchResult, 'score'>, title: string, body: string, boost = 0) => {
    const s = score(q, title, body)
    if (s) out.push({ ...r, score: s + boost })
  }
  const projName = new Map(data.projects.map((p) => [p.id, p.name]))
  for (const t of data.tasks) {
    const sub = t.subtasks.map((x) => x.title).join(' ')
    add({ kind: 'task', id: t.id, title: t.title, path: t.projectId ? `/proiecte/${t.projectId}` : '/taskuri', done: t.done,
      snippet: [t.projectId && projName.get(t.projectId), t.notes, sub].filter(Boolean).join(' · ') || undefined },
    t.title, `${t.notes} ${sub} ${t.projectId ? projName.get(t.projectId) ?? '' : ''}`, t.done ? -1 : 0.5)
  }
  for (const n of data.notes) add({ kind: 'note', id: n.id, title: n.title || 'Fără titlu', path: `/notite/${n.id}`, snippet: snippet(n.body, q) }, `${n.title} ${n.tags.join(' ')}`, n.body, n.pinned ? 0.3 : 0)
  for (const p of data.projects) add({ kind: 'project', id: p.id, title: p.name, path: `/proiecte/${p.id}`, snippet: p.description || undefined }, p.name, p.description, 1)
  for (const h of data.habits) add({ kind: 'habit', id: h.id, title: `${h.icon} ${h.name}`, path: '/obiceiuri' }, h.name, '')
  for (const d of data.designs) add({ kind: 'design', id: d.id, title: d.name, path: `/design3d/${d.id}`, snippet: d.material }, d.name, `${d.templateId} ${d.material}`)
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}

export const KIND_LABEL: Record<ResultKind, string> = { task: 'Taskuri', note: 'Notițe', project: 'Proiecte', habit: 'Obiceiuri', design: 'Design 3D' }
