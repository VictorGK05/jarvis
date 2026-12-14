import { useState, type FormEvent } from 'react'
import type { Project, ProjectStatus } from '../../data/models'
import { useRepos } from '../../data'
import { btnCls, btnGhostCls, inputCls, Modal } from '../../ui/Modal'

export const PROJECT_COLORS = ['#00e5ff', '#ffb627', '#ff4d3d', '#7cff6b', '#b388ff', '#ff6ec7', '#4d8bff', '#e0e0e0']
export const STATUS_LABEL: Record<ProjectStatus, string> = { activ: 'Activ', pauza: 'Pauză', gata: 'Gata', arhivat: 'Arhivat' }

export function ProjectEditor({ project, onClose, onDeleted }: { project?: Project; onClose: () => void; onDeleted?: () => void }) {
  const { projects } = useRepos()
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0]!)
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'activ')

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const data = { name: name.trim(), description, color, status }
    if (project) await projects.update(project.id, data)
    else await projects.create(data)
    onClose()
  }

  return (
    <Modal title={project ? 'Editează proiect' : 'Proiect nou'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Numele proiectului" className={inputCls} />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descriere" rows={2} className={inputCls} />
        <div>
          <p className="mb-1 text-xs text-muted">Culoare</p>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((c) => (
              <button type="button" key={c} onClick={() => setColor(c)} aria-label={`Culoare ${c}`} aria-pressed={color === c}
                className={`h-8 w-8 rounded-full border-2 ${color === c ? 'border-text' : 'border-transparent'}`} style={{ background: c }} />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">Status</p>
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(STATUS_LABEL) as ProjectStatus[]).map((s) => (
              <button type="button" key={s} onClick={() => setStatus(s)}
                className={`rounded-lg border py-2 text-xs ${status === s ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>{STATUS_LABEL[s]}</button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          {project && (
            <button type="button" className="rounded-lg border border-alert/50 px-3 text-sm text-alert"
              onClick={async () => { await projects.remove(project.id); onDeleted?.(); onClose() }}>Șterge</button>
          )}
          <button type="button" onClick={onClose} className={`${btnGhostCls} flex-1`}>Renunță</button>
          <button type="submit" className={`${btnCls} flex-1`}>Salvează</button>
        </div>
      </form>
    </Modal>
  )
}
