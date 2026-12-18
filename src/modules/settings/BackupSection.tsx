import { useRef, useState } from 'react'
import { useRepos } from '../../data'
import type { Settings } from '../../data/models'
import { backupFilename, backupSummary, parseBackup, type BackupData, type ImportMode } from '../../data/logic/backup'
import { saveFile } from '../../lib/download'
import { pl } from '../../lib/format'
import { ago } from '../../lib/device'
import { btnCls, btnGhostCls } from '../../ui/Modal'

const LABELS: Record<string, [string, string]> = {
  tasks: ['task', 'taskuri'], notes: ['notiță', 'notițe'], projects: ['proiect', 'proiecte'], habits: ['obicei', 'obiceiuri'], habitLogs: ['bifare', 'bifări'],
  focus: ['sesiune focus', 'sesiuni focus'], designs: ['design', 'designuri'], devices: ['dispozitiv', 'dispozitive'],
}

/** Backup: export / import JSON, ștergere totală. */
export function BackupSection({ s }: { s: Settings }) {
  const { backup, settings } = useRepos()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupData>()
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const [confirmClear, setConfirmClear] = useState(false)

  const exportNow = async () => {
    const b = await backup.exportAll()
    saveFile(JSON.stringify(b, null, 1), backupFilename(b.exportedAt), 'application/json')
    await settings.update({ lastBackupAt: b.exportedAt })
    setMsg({ ok: true, text: 'Backup descărcat.' })
  }

  const pick = async (f?: File) => {
    if (!f) return
    const r = parseBackup(await f.text())
    if (file.current) file.current.value = ''
    if (!r.ok) { setPending(undefined); setMsg({ ok: false, text: r.error }); return }
    setMsg(undefined)
    setPending(r.backup)
  }

  const doImport = async (mode: ImportMode) => {
    if (!pending) return
    const st = await backup.importAll(pending, mode)
    setPending(undefined)
    setMsg({ ok: true, text: mode === 'replace' ? `Date înlocuite din backup (${st.added} elemente).` : `Îmbinat: ${st.added} noi, ${st.updated} actualizate, ${st.skipped} neschimbate.` })
  }

  return (
    <div className="hud-panel mt-3 space-y-4 p-4">
      <h2 className="hud-title text-sm">Backup</h2>
      <p className="text-xs text-muted">
        Datele stau doar în acest browser. Ultimul backup: <span className="text-text">{s.lastBackupAt ? ago(s.lastBackupAt, Date.now()) : 'niciodată'}</span>.
      </p>
      <div className="flex gap-2">
        <button onClick={() => void exportNow()} className={`${btnCls} flex-1`}>Exportă (JSON)</button>
        <button onClick={() => file.current?.click()} className={`${btnGhostCls} flex-1`}>Importă…</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Fișier backup" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>

      {pending && (
        <div className="rounded-lg border border-cyan/40 bg-cyan/5 p-3 text-sm">
          <p>Backup din {new Date(pending.exportedAt).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })}:</p>
          <p className="mt-1 text-xs text-muted">
            {Object.entries(backupSummary(pending)).filter(([, n]) => n).map(([k, n]) => pl(n, ...LABELS[k]!)).join(', ') || 'gol'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => void doImport('merge')} className={`${btnCls} flex-1`}>Îmbină</button>
            <button onClick={() => void doImport('replace')} className="flex-1 rounded-lg border border-alert/50 px-3 py-2 text-sm text-alert">Înlocuiește tot</button>
            <button onClick={() => setPending(undefined)} className={btnGhostCls}>Renunță</button>
          </div>
          <p className="mt-2 text-[11px] text-muted">Îmbină = păstrează ce e mai nou. Înlocuiește = datele de acum dispar.</p>
        </div>
      )}

      {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-cyan' : 'text-alert'}`}>{msg.text}</p>}

      <div className="border-t border-line pt-3">
        {confirmClear ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-alert">Ștergeți definitiv toate datele?</span>
            <button onClick={async () => { await backup.clearAll(); setConfirmClear(false); setMsg({ ok: true, text: 'Toate datele au fost șterse.' }) }}
              className="rounded-lg border border-alert bg-alert/15 px-3 py-1.5 text-alert">Da, șterge tot</button>
            <button onClick={() => setConfirmClear(false)} className={btnGhostCls}>Nu</button>
          </div>
        ) : (
          <button onClick={() => setConfirmClear(true)} className="text-xs text-alert/80">Șterge toate datele de pe acest dispozitiv…</button>
        )}
      </div>
    </div>
  )
}
