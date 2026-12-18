import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useLive, useRepos } from '../../data'
import type { Note, Project, Task } from '../../data/models'
import { sortNotes } from '../../data/logic/notes'
import { NoteCard } from '../notes/NoteCard'
import { projectProgress, sortTasks } from '../../data/logic/tasks'
import { Icon } from '../../ui/Icon'
import { inputCls } from '../../ui/Modal'
import { TaskList } from '../tasks/TaskList'
import { ProjectEditor, STATUS_LABEL } from './ProjectEditor'
import { ProgressBar } from './ProjectsPage'

export default function ProjectDetail() {
  const { id = '' } = useParams()
  const repos = useRepos()
  const navigate = useNavigate()
  const projects = useLive<Project[]>((r) => r.projects)
  const tasks = useLive<Task[]>((r) => r.tasks) ?? []
  const notes = useLive<Note[]>((r) => r.notes) ?? []
  const [editing, setEditing] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const [quick, setQuick] = useState('')
  const project = projects?.find((p) => p.id === id)

  // ține minte ultima deschidere (pt. briefing și „continuă de unde ai rămas”)
  useEffect(() => {
    if (id) repos.projects.update(id, { lastOpenedAt: Date.now() }).catch(() => {})
  }, [id, repos])

  if (projects === undefined) return <p className="p-6 text-muted">Se încarcă…</p>
  if (!project) return <p className="p-6 text-muted">Proiectul nu există. <Link to="/proiecte" className="text-cyan">Înapoi</Link></p>

  const mine = tasks.filter((t) => t.projectId === id)
  const open = sortTasks(mine.filter((t) => !t.done))
  const done = mine.filter((t) => t.done)
  const pr = projectProgress(tasks, id)
  const projectNotes = sortNotes(notes.filter((n) => n.projectId === id))

  const newNote = async () => {
    const n = await repos.notes.create({ title: '', body: '', tags: [], pinned: false, projectId: id })
    navigate(`/notite/${n.id}`)
  }

  const addQuick = async (e: FormEvent) => {
    e.preventDefault()
    if (!quick.trim()) return
    await repos.tasks.create({ title: quick.trim(), notes: '', priority: 2, hasTime: false, subtasks: [], done: false, projectId: id })
    setQuick('')
  }

  return (
    <section className="mx-auto max-w-2xl p-4 md:p-8">
      <Link to="/proiecte" className="flex items-center gap-1 text-sm text-muted"><Icon name="back" className="h-4 w-4" /> Proiecte</Link>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-hud text-2xl font-semibold leading-tight" style={{ color: project.color }}>{project.name}</h1>
          <p className="mt-1 text-xs text-muted">{STATUS_LABEL[project.status]}</p>
        </div>
        <button onClick={() => setEditing(true)} className="rounded-lg border border-line px-3 py-2 text-sm text-muted">Editează</button>
      </div>
      {project.description && <p className="mt-2 text-sm text-muted">{project.description}</p>}
      <div className="mt-4 flex items-center gap-3">
        <ProgressBar percent={pr.percent} color={project.color} />
        <span className="shrink-0 text-xs text-muted">{pr.percent}%</span>
      </div>

      <form onSubmit={addQuick} className="mt-6 flex gap-2">
        <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Adaugă rapid un task…" className={inputCls} />
        <button type="submit" aria-label="Adaugă" className="rounded-lg border border-cyan/50 bg-cyan/10 px-3 text-cyan"><Icon name="plus" className="h-5 w-5" /></button>
      </form>

      <h2 className="hud-title mt-6 mb-2 text-xs">De făcut ({open.length})</h2>
      <TaskList tasks={open} projects={projects} empty="Nimic rămas. Proiect impecabil." />

      {done.length > 0 && (
        <button onClick={() => setShowDone((s) => !s)} className="mt-6 text-sm text-muted">
          {showDone ? 'Ascunde' : 'Arată'} finalizatele ({done.length})
        </button>
      )}
      {showDone && <div className="mt-2"><TaskList tasks={done} projects={projects} empty="" /></div>}

      <div className="mt-8 mb-2 flex items-center justify-between">
        <h2 className="hud-title text-xs">Notițe ({projectNotes.length})</h2>
        <button onClick={newNote} className="flex items-center gap-1 text-sm text-cyan"><Icon name="plus" className="h-4 w-4" /> Notiță</button>
      </div>
      {projectNotes.length === 0 ? <p className="text-sm text-muted">Nicio notiță legată de proiect.</p> : (
        <ul className="grid gap-2">{projectNotes.map((n) => <NoteCard key={n.id} note={n} />)}</ul>
      )}

      <AnimatePresence>
        {editing && <ProjectEditor project={project} onClose={() => setEditing(false)} onDeleted={() => navigate('/proiecte')} />}
      </AnimatePresence>
    </section>
  )
}
