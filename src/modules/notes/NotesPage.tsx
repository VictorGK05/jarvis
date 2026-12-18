import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLive, useRepos } from '../../data'
import type { Note, Project } from '../../data/models'
import { allTags, searchNotes, sortNotes } from '../../data/logic/notes'
import { Icon } from '../../ui/Icon'
import { inputCls } from '../../ui/Modal'
import { NoteCard } from './NoteCard'

export default function NotesPage() {
  const repos = useRepos()
  const navigate = useNavigate()
  const notes = useLive<Note[]>((r) => r.notes)
  const projects = useLive<Project[]>((r) => r.projects) ?? []
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string>()
  const byId = new Map(projects.map((p) => [p.id, p]))

  const tags = notes ? allTags(notes) : []
  const shown = sortNotes(searchNotes((notes ?? []).filter((n) => !tag || n.tags.includes(tag)), query))

  const create = async () => {
    const n = await repos.notes.create({ title: '', body: '', tags: tag ? [tag] : [], pinned: false })
    navigate(`/notite/${n.id}`)
  }

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="hud-title glow text-xl">Notițe</h1>
        <button onClick={create} className="flex items-center gap-1 rounded-lg border border-cyan/50 bg-cyan/10 px-3 py-2 text-sm text-cyan">
          <Icon name="plus" className="h-4 w-4" /> Notiță nouă
        </button>
      </div>

      <div className="relative mt-4">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută în notițe…" className={`${inputCls} pl-9`} />
      </div>

      {tags.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {tags.map(({ tag: t, count }) => (
            <button key={t} onClick={() => setTag(tag === t ? undefined : t)} aria-pressed={tag === t}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs ${tag === t ? 'border-cyan bg-cyan/15 text-cyan' : 'border-line text-muted'}`}>
              #{t} <span className="opacity-60">{count}</span>
            </button>
          ))}
        </div>
      )}

      {notes === undefined ? <p className="mt-6 text-muted">Se încarcă…</p> : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">
          {notes.length === 0 ? 'Nicio notiță. Memoria mea e impecabilă, dar a ta merită ajutor.' : 'Nimic găsit, domnule.'}
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {shown.map((n) => <NoteCard key={n.id} note={n} project={n.projectId ? byId.get(n.projectId) : undefined} />)}
        </ul>
      )}
    </section>
  )
}
