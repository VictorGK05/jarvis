import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import type { Project, Task } from '../../data/models'
import { useRepos } from '../../data'
import { TaskItem } from './TaskItem'
import { TaskEditor } from './TaskEditor'

/** Listă de taskuri cu bifare și editare. Folosită în Taskuri și în detaliile proiectului. */
export function TaskList({ tasks, projects, empty }: { tasks: Task[]; projects: Project[]; empty: string }) {
  const repos = useRepos()
  const [editing, setEditing] = useState<Task>()
  const byId = new Map(projects.map((p) => [p.id, p]))

  const toggle = (t: Task) => (t.done ? repos.tasks.uncomplete(t.id) : repos.tasks.complete(t.id))

  return (
    <>
      {tasks.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((t) => (
              <TaskItem key={t.id} task={t} project={t.projectId ? byId.get(t.projectId) : undefined}
                onToggle={() => void toggle(t)} onOpen={() => setEditing(t)} />
            ))}
          </AnimatePresence>
        </ul>
      )}
      <AnimatePresence>
        {editing && <TaskEditor task={editing} projects={projects} onClose={() => setEditing(undefined)} />}
      </AnimatePresence>
    </>
  )
}
