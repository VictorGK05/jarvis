import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useLive } from '../../data'
import type { Design3D, Habit, Note, Project, Task } from '../../data/models'
import { KIND_LABEL, searchAll, type ResultKind } from '../../data/logic/search'
import { normalize } from '../../lib/text'
import { Icon } from '../../ui/Icon'

const ORDER: ResultKind[] = ['task', 'note', 'project', 'habit', 'design']

/** Evidențiază cuvintele căutate (fără diacritice) păstrând textul original. */
function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>
  const n = normalize(text)
  // normalize păstrează lungimea pt. litere românești (ă→a etc.), deci indicii se potrivesc
  const marks: [number, number][] = []
  for (const w of words) { let i = n.indexOf(w); while (i >= 0) { marks.push([i, i + w.length]); i = n.indexOf(w, i + w.length) } }
  if (!marks.length || n.length !== text.length) return <>{text}</>
  marks.sort((a, b) => a[0] - b[0])
  const out: React.ReactNode[] = []
  let pos = 0
  for (const [s, e] of marks) {
    if (s < pos) continue
    out.push(text.slice(pos, s), <mark key={s} className="rounded bg-cyan/25 px-0.5 text-text">{text.slice(s, e)}</mark>)
    pos = e
  }
  out.push(text.slice(pos))
  return <>{out}</>
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const input = useRef<HTMLInputElement>(null)
  const tasks = useLive<Task[]>((r) => r.tasks) ?? []
  const notes = useLive<Note[]>((r) => r.notes) ?? []
  const projects = useLive<Project[]>((r) => r.projects) ?? []
  const habits = useLive<Habit[]>((r) => r.habits) ?? []
  const designs = useLive<Design3D[]>((r) => r.designs) ?? []

  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => {
    const id = setTimeout(() => setParams(q ? { q } : {}, { replace: true }), 250)
    return () => clearTimeout(id)
  }, [q, setParams])

  const results = useMemo(() => searchAll({ tasks, notes, projects, habits, designs }, q), [tasks, notes, projects, habits, designs, q])
  // evidențiem doar cuvinte de cel puțin 2 litere (o literă ar colora tot)
  const words = normalize(q).split(/\s+/).filter((w) => w.length >= 2)
  const groups = ORDER.map((k) => [k, results.filter((r) => r.kind === k)] as const).filter(([, l]) => l.length)

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <h1 className="hud-title glow text-xl">Căutare</h1>
      <div className="hud-panel mt-4 flex items-center gap-2 px-3 focus-within:border-cyan/60">
        <Icon name="search" className="h-5 w-5 text-cyan" />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Taskuri, notițe, proiecte, obiceiuri, designuri…" type="text" inputMode="search" enterKeyHint="search" role="searchbox"
          aria-label="Caută" className="min-w-0 flex-1 bg-transparent py-3 text-base text-text placeholder:text-muted focus:outline-none" />
        {q && <button onClick={() => setQ('')} aria-label="Șterge căutarea" className="text-muted"><Icon name="close" className="h-5 w-5" /></button>}
      </div>

      {q.trim() && <p className="mt-3 text-xs text-muted">{results.length ? `${results.length} ${results.length === 1 ? 'rezultat' : 'rezultate'}` : 'Nimic găsit. Încercați alt cuvânt.'}</p>}

      {groups.map(([kind, list]) => (
        <div key={kind} className="mt-4">
          <h2 className="hud-title text-xs">{KIND_LABEL[kind]} · {list.length}</h2>
          <ul className="mt-2 space-y-2">
            {list.map((r) => (
              <motion.li key={r.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                <Link to={r.path} className={`hud-panel block px-4 py-3 active:bg-cyan/10 ${r.done ? 'opacity-60' : ''}`}>
                  <p className={`text-sm font-medium ${r.done ? 'line-through' : ''}`}><Highlight text={r.title} words={words} /></p>
                  {r.snippet && <p className="mt-0.5 line-clamp-2 text-xs text-muted"><Highlight text={r.snippet} words={words} /></p>}
                </Link>
              </motion.li>
            ))}
          </ul>
        </div>
      ))}

      {!q.trim() && <p className="mt-8 text-center text-xs text-muted">Sau spuneți: „caută filament”, „unde am scris despre rază”. Pe PC: Ctrl+K sau „/”.</p>}
    </section>
  )
}
