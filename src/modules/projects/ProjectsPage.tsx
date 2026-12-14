import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useLive } from '../../data'
import type { Project, Task } from '../../data/models'
import { projectProgress } from '../../data/logic/tasks'
import { Icon } from '../../ui/Icon'
import { ProjectEditor, STATUS_LABEL } from './ProjectEditor'

const ORDER = { activ: 0, pauza: 1, gata: 2, arhivat: 3 } as const

export function ProgressBar({ percent, color }: { percent: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/60">
      <motion.div className="h-full rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }}
        initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 0.6 }} />
    </div>
  )
}

export default function ProjectsPage() {
  const projects = useLive<Project[]>((r) => r.projects)
  const tasks = useLive<Task[]>((r) => r.tasks) ?? []
  const [adding, setAdding] = useState(false)
  const sorted = [...(projects ?? [])].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="hud-title glow text-xl">Proiecte</h1>
        <button onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-lg border border-cyan/50 bg-cyan/10 px-3 py-2 text-sm text-cyan">
          <Icon name="plus" className="h-4 w-4" /> Proiect nou
        </button>
      </div>

      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {sorted.map((p) => {
          const pr = projectProgress(tasks, p.id)
          return (
            <motion.li key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Link to={`/proiecte/${p.id}`} className={`hud-panel block p-4 ${p.status === 'arhivat' ? 'opacity-50' : ''}`}
                style={{ borderLeft: `3px solid ${p.color}` }}>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-hud text-lg font-semibold leading-tight">{p.name}</h2>
                  <span className="shrink-0 rounded border border-line px-2 py-0.5 text-[11px] text-muted">{STATUS_LABEL[p.status]}</span>
                </div>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>}
                <div className="mt-3 flex items-center gap-3">
                  <ProgressBar percent={pr.percent} color={p.color} />
                  <span className="shrink-0 text-xs text-muted">{pr.done}/{pr.total} · {pr.percent}%</span>
                </div>
              </Link>
            </motion.li>
          )
        })}
      </ul>
      {projects?.length === 0 && <p className="py-10 text-center text-sm text-muted">Niciun proiect. Momentul perfect pentru unul nou.</p>}

      <AnimatePresence>{adding && <ProjectEditor onClose={() => setAdding(false)} />}</AnimatePresence>
    </section>
  )
}
