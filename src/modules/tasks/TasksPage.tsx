import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useLive } from '../../data'
import type { Project, Task } from '../../data/models'
import { filterTasks, sortTasks, type TaskView } from '../../data/logic/tasks'
import { Icon } from '../../ui/Icon'
import { TaskList } from './TaskList'
import { TaskEditor } from './TaskEditor'

const VIEWS: [TaskView, string][] = [['azi', 'Azi'], ['urmatoarele', 'Următoarele'], ['toate', 'Toate'], ['finalizate', 'Finalizate']]
const EMPTY: Record<TaskView, string> = {
  azi: 'Nimic pentru azi. O zi liberă, domnule — rar, dar se întâmplă.',
  urmatoarele: 'Niciun termen viitor.',
  toate: 'Lista e goală. Suspect de productiv.',
  finalizate: 'Încă nimic finalizat.',
}

export default function TasksPage() {
  const tasks = useLive<Task[]>((r) => r.tasks)
  const projects = useLive<Project[]>((r) => r.projects) ?? []
  const [view, setView] = useState<TaskView>('azi')
  const [adding, setAdding] = useState(false)

  const shown = tasks ? (view === 'finalizate' ? filterTasks(tasks, view) : sortTasks(filterTasks(tasks, view))) : []
  const count = (v: TaskView) => (tasks ? filterTasks(tasks, v).length : 0)

  return (
    <section className="mx-auto max-w-2xl p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="hud-title glow text-xl">Taskuri</h1>
        <button onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-lg border border-cyan/50 bg-cyan/10 px-3 py-2 text-sm text-cyan">
          <Icon name="plus" className="h-4 w-4" /> Task nou
        </button>
      </div>

      <div role="tablist" className="mt-4 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel/60 p-1">
        {VIEWS.map(([v, label]) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm ${view === v ? 'bg-cyan/15 text-cyan' : 'text-muted'}`}>
            {label}{v !== 'finalizate' && count(v) > 0 && <span className="ml-1 text-xs opacity-70">{count(v)}</span>}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tasks === undefined ? <p className="text-muted">Se încarcă…</p> : <TaskList tasks={shown} projects={projects} empty={EMPTY[view]} />}
      </div>

      <AnimatePresence>
        {adding && <TaskEditor projects={projects} onClose={() => setAdding(false)} />}
      </AnimatePresence>
    </section>
  )
}
