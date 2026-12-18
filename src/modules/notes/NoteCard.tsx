import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { Note, Project } from '../../data/models'
import { stripMarkdown } from '../../lib/markdown'
import { formatDue } from '../../lib/format'
import { Icon } from '../../ui/Icon'

export function NoteCard({ note, project }: { note: Note; project?: Project }) {
  const preview = stripMarkdown(note.body)
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <Link to={`/notite/${note.id}`} className="hud-panel block p-3"
        style={project ? { borderLeft: `3px solid ${project.color}` } : undefined}>
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 truncate font-semibold">{note.title || 'Fără titlu'}</h3>
          {note.pinned && <Icon name="pin" className="h-4 w-4 shrink-0 text-gold" />}
        </div>
        {preview && <p className="mt-1 line-clamp-2 text-sm text-muted">{preview}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{formatDue(note.updatedAt, true)}</span>
          {project && <span>· {project.name}</span>}
          {note.tags.map((t) => <span key={t} className="rounded border border-line px-1.5 text-cyan-dim">#{t}</span>)}
        </div>
      </Link>
    </motion.li>
  )
}
