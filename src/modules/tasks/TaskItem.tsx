import { motion } from 'framer-motion'
import type { Project, Task } from '../../data/models'
import { isOverdue } from '../../data/logic/tasks'
import { formatDue } from '../../lib/format'
import { Icon } from '../../ui/Icon'

const PRIO_COLOR = { 1: 'border-alert', 2: 'border-gold', 3: 'border-cyan-dim' } as const

/** Un rând de task: bifă, titlu, termen, proiect, subtaskuri. */
export function TaskItem({ task, project, onToggle, onOpen }: {
  task: Task; project?: Project; onToggle: () => void; onOpen: () => void
}) {
  const overdue = isOverdue(task)
  const subDone = task.subtasks.filter((s) => s.done).length
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}
      className="hud-panel flex items-start gap-3 p-3">
      <button onClick={onToggle} aria-label={task.done ? 'Debifează' : 'Bifează'}
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${PRIO_COLOR[task.priority]} ${task.done ? 'bg-cyan/20 text-cyan' : 'text-transparent'}`}>
        <Icon name="check" className="h-4 w-4" />
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className={`break-words ${task.done ? 'text-muted line-through' : 'text-text'}`}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {task.dueAt !== undefined && (
            <span className={overdue ? 'text-alert' : ''}>{formatDue(task.dueAt, task.hasTime)}</span>
          )}
          {task.recurrence && <span className="flex items-center gap-1"><Icon name="repeat" className="h-3 w-3" />{task.recurrence.kind}</span>}
          {task.subtasks.length > 0 && <span>{subDone}/{task.subtasks.length} subtaskuri</span>}
          {project && (
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ background: project.color }} />{project.name}
            </span>
          )}
        </div>
      </button>
    </motion.li>
  )
}
