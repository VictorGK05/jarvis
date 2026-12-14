import { useState, type FormEvent } from 'react'
import type { Priority, Project, Recurrence, Subtask, Task } from '../../data/models'
import { useRepos } from '../../data'
import { fromInputs, toDateInput, toTimeInput } from '../../lib/format'
import { uuid } from '../../lib/id'
import { Icon } from '../../ui/Icon'
import { btnCls, btnGhostCls, inputCls, Modal } from '../../ui/Modal'

const ZILE_SCURT = ['D', 'L', 'Ma', 'Mi', 'J', 'V', 'S']

/** Formular de creare/editare task. `task` lipsă = task nou. */
export function TaskEditor({ task, projects, defaultProjectId, onClose }: {
  task?: Task; projects: Project[]; defaultProjectId?: string; onClose: () => void
}) {
  const { tasks } = useRepos()
  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 2)
  const [date, setDate] = useState(task?.dueAt !== undefined ? toDateInput(task.dueAt) : '')
  const [time, setTime] = useState(task?.dueAt !== undefined && task.hasTime ? toTimeInput(task.dueAt) : '')
  const [projectId, setProjectId] = useState(task?.projectId ?? defaultProjectId ?? '')
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? [])
  const [newSub, setNewSub] = useState('')
  const [rec, setRec] = useState<Recurrence | undefined>(task?.recurrence)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    let dueAt = fromInputs(date, time)
    // recurent fără dată → începe azi
    if (rec && dueAt === undefined) dueAt = fromInputs(toDateInput(Date.now()), time)
    const data = {
      title: title.trim(), notes, priority, dueAt, hasTime: !!time && dueAt !== undefined,
      projectId: projectId || undefined, subtasks, recurrence: rec,
    }
    if (task) await tasks.update(task.id, data)
    else await tasks.create({ ...data, done: false })
    onClose()
  }

  const remove = async () => {
    if (task) await tasks.remove(task.id)
    onClose()
  }

  const addSub = () => {
    if (!newSub.trim()) return
    setSubtasks((s) => [...s, { id: uuid(), title: newSub.trim(), done: false }])
    setNewSub('')
  }

  return (
    <Modal title={task ? 'Editează task' : 'Task nou'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ce trebuie făcut?" className={inputCls} />

        <div>
          <p className="mb-1 text-xs text-muted">Prioritate</p>
          <div className="grid grid-cols-3 gap-2">
            {([[1, 'Mare', 'border-alert text-alert'], [2, 'Medie', 'border-gold text-gold'], [3, 'Mică', 'border-cyan-dim text-cyan-dim']] as const).map(([p, label, cls]) => (
              <button type="button" key={p} onClick={() => setPriority(p)}
                className={`rounded-lg border py-2 text-sm ${priority === p ? `${cls} bg-white/5` : 'border-line text-muted'}`}>{label}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">Termen
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} mt-1`} />
          </label>
          <label className="text-xs text-muted">Ora (opțional)
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${inputCls} mt-1`} />
          </label>
        </div>

        <label className="block text-xs text-muted">Proiect
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`${inputCls} mt-1`}>
            <option value="">— fără proiect —</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>

        <div>
          <p className="mb-1 text-xs text-muted">Repetare</p>
          <div className="grid grid-cols-3 gap-2">
            {([['nu', 'Nu'], ['zilnic', 'Zilnic'], ['saptamanal', 'Săptămânal']] as const).map(([k, label]) => {
              const active = (rec?.kind ?? 'nu') === k
              return (
                <button type="button" key={k} className={`rounded-lg border py-2 text-sm ${active ? 'border-cyan text-cyan bg-cyan/10' : 'border-line text-muted'}`}
                  onClick={() => setRec(k === 'nu' ? undefined : k === 'zilnic' ? { kind: 'zilnic' } : { kind: 'saptamanal', days: [new Date().getDay()] })}>
                  {label}
                </button>
              )
            })}
          </div>
          {rec?.kind === 'saptamanal' && (
            <div className="mt-2 flex justify-between gap-1">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = rec.days.includes(d)
                return (
                  <button type="button" key={d} aria-pressed={on}
                    onClick={() => setRec({ kind: 'saptamanal', days: on ? rec.days.filter((x) => x !== d) : [...rec.days, d] })}
                    className={`h-9 flex-1 rounded-md border text-xs ${on ? 'border-cyan text-cyan bg-cyan/10' : 'border-line text-muted'}`}>
                    {ZILE_SCURT[d]}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div>
          <p className="mb-1 text-xs text-muted">Subtaskuri</p>
          <ul className="space-y-1">
            {subtasks.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <input type="checkbox" checked={s.done} className="h-4 w-4 accent-cyan"
                  onChange={() => setSubtasks((all) => all.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
                <span className={`flex-1 text-sm ${s.done ? 'text-muted line-through' : ''}`}>{s.title}</span>
                <button type="button" aria-label="Șterge subtask" className="text-muted"
                  onClick={() => setSubtasks((all) => all.filter((x) => x.id !== s.id))}><Icon name="close" className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Adaugă subtask"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub() } }} className={inputCls} />
            <button type="button" onClick={addSub} aria-label="Adaugă subtask" className={btnGhostCls}><Icon name="plus" className="h-4 w-4" /></button>
          </div>
        </div>

        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalii (opțional)" rows={2} className={inputCls} />

        <div className="flex gap-2">
          {task && <button type="button" onClick={remove} aria-label="Șterge task" className="rounded-lg border border-alert/50 px-3 text-alert"><Icon name="trash" className="h-5 w-5" /></button>}
          <button type="button" onClick={onClose} className={`${btnGhostCls} flex-1`}>Renunță</button>
          <button type="submit" className={`${btnCls} flex-1`}>Salvează</button>
        </div>
      </form>
    </Modal>
  )
}
