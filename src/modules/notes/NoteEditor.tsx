import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLive, useRepos } from '../../data'
import type { Note, Project } from '../../data/models'
import { parseTags } from '../../data/logic/notes'
import { renderMarkdown } from '../../lib/markdown'
import { useDebouncedCallback } from '../../lib/useDebouncedCallback'
import { Icon } from '../../ui/Icon'
import { inputCls } from '../../ui/Modal'

type Draft = Pick<Note, 'title' | 'body' | 'tags' | 'pinned' | 'projectId'>

/** Editor de notiță cu salvare automată (debounce 600 ms + la ieșire). */
export default function NoteEditor() {
  const { id = '' } = useParams()
  const repos = useRepos()
  const navigate = useNavigate()
  const projects = useLive<Project[]>((r) => r.projects) ?? []
  const [draft, setDraft] = useState<Draft>()
  const [missing, setMissing] = useState(false)
  const [preview, setPreview] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [status, setStatus] = useState<'salvat' | 'nesalvat'>('salvat')
  const deleted = useRef(false)

  // încărcăm o singură dată: actualizările live nu trebuie să suprascrie ce scrii
  useEffect(() => {
    let alive = true
    repos.notes.get(id).then((n) => {
      if (!alive) return
      if (!n) { setMissing(true); return }
      setDraft({ title: n.title, body: n.body, tags: n.tags, pinned: n.pinned, projectId: n.projectId })
      setTagInput(n.tags.join(', '))
      setPreview(!!n.body)
    })
    return () => { alive = false }
  }, [id, repos])

  const save = useDebouncedCallback((d: Draft) => {
    if (deleted.current) return
    repos.notes.update(id, d).then(() => setStatus('salvat')).catch((e) => console.error(e))
  }, 600)

  const change = (patch: Partial<Draft>) => {
    if (!draft) return
    const next = { ...draft, ...patch }
    setDraft(next)
    setStatus('nesalvat')
    save.call(next)
  }

  const remove = async () => {
    deleted.current = true
    await repos.notes.remove(id)
    navigate('/notite')
  }

  if (missing) return <p className="p-6 text-muted">Notița nu există. <Link to="/notite" className="text-cyan">Înapoi</Link></p>
  if (!draft) return <p className="p-6 text-muted">Se încarcă…</p>

  return (
    <section className="mx-auto flex max-w-2xl flex-col p-4 md:p-8">
      <div className="flex items-center justify-between gap-2">
        <Link to="/notite" onClick={() => save.flush()} className="flex items-center gap-1 text-sm text-muted">
          <Icon name="back" className="h-4 w-4" /> Notițe
        </Link>
        <span className={`text-xs ${status === 'salvat' ? 'text-muted' : 'text-gold'}`} aria-live="polite">
          {status === 'salvat' ? 'Salvat' : 'Se salvează…'}
        </span>
      </div>

      <input value={draft.title} onChange={(e) => change({ title: e.target.value })} placeholder="Titlu"
        className="mt-3 w-full bg-transparent font-hud text-2xl font-semibold text-cyan placeholder:text-muted/60 focus:outline-none focus-visible:outline-none" />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button onClick={() => change({ pinned: !draft.pinned })} aria-pressed={draft.pinned}
          className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs ${draft.pinned ? 'border-gold text-gold' : 'border-line text-muted'}`}>
          <Icon name="pin" className="h-4 w-4" /> {draft.pinned ? 'Fixată' : 'Fixează'}
        </button>
        <button onClick={() => setPreview((p) => !p)}
          className="flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs text-muted">
          <Icon name={preview ? 'edit' : 'eye'} className="h-4 w-4" /> {preview ? 'Editează' : 'Previzualizare'}
        </button>
        <select value={draft.projectId ?? ''} onChange={(e) => change({ projectId: e.target.value || undefined })}
          aria-label="Proiect" className="rounded-lg border border-line bg-bg/60 px-2 py-1.5 text-xs text-muted">
          <option value="">fără proiect</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button onClick={remove} aria-label="Șterge notița" className="ml-auto rounded-lg border border-alert/40 p-1.5 text-alert">
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </div>

      <input value={tagInput} placeholder="Etichete: idei, roblox…" aria-label="Etichete"
        onChange={(e) => { setTagInput(e.target.value); change({ tags: parseTags(e.target.value) }) }}
        className={`${inputCls} mt-3 text-sm`} />

      {preview ? (
        <div className="md hud-panel mt-3 min-h-[40vh] p-4" onDoubleClick={() => setPreview(false)}
          dangerouslySetInnerHTML={{ __html: renderMarkdown(draft.body) || '<p style="opacity:.5">Gol. Apasă „Editează”.</p>' }} />
      ) : (
        <textarea autoFocus={!draft.body} value={draft.body} onChange={(e) => change({ body: e.target.value })}
          onBlur={() => save.flush()}
          placeholder={'Scrie aici…\n\n# Titlu\n- listă\n- [ ] de bifat\n**bold**, *italic*'}
          className={`${inputCls} mt-3 min-h-[50vh] resize-y font-sans leading-relaxed`} />
      )}
    </section>
  )
}
