import { useState } from 'react'
import { motion } from 'framer-motion'
import { useLive, useRepos } from '../../data'
import type { Task } from '../../data/models'
import { formatClock, formatMinutes, minutesOn, weekStats } from '../../data/logic/focus'
import { dateKey } from '../../data/logic/habits'
import { sortTasks } from '../../data/logic/tasks'
import { useFocus } from '../../app/focusContext'
import { btnCls, btnGhostCls, inputCls } from '../../ui/Modal'

const PRESETS = [15, 25, 50]
const R = 110
const C = 2 * Math.PI * R

function Ring({ fraction, children }: { fraction: number; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto h-64 w-64">
      <svg viewBox="0 0 260 260" className="h-full w-full -rotate-90">
        <circle cx="130" cy="130" r={R} fill="none" stroke="var(--color-line)" strokeWidth="6" />
        <circle cx="130" cy="130" r={R} fill="none" stroke="var(--color-cyan)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - fraction)} style={{ filter: 'drop-shadow(0 0 6px var(--color-cyan))', transition: 'stroke-dashoffset 1s linear' }} />
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1="130" y1="8" x2="130" y2={i % 5 ? 12 : 16} stroke="var(--color-cyan-dim)" strokeOpacity={0.5} transform={`rotate(${i * 6} 130 130)`} />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export default function FocusPage() {
  const { focus } = useRepos()
  const { active, remaining, sessions } = useFocus()
  const tasks = useLive<Task[]>((r) => r.tasks) ?? []
  const [minutes, setMinutes] = useState(25)
  const [taskId, setTaskId] = useState('')
  const now = Date.now()
  const open = sortTasks(tasks.filter((t) => !t.done))
  const week = weekStats(sessions, now)
  const max = Math.max(60, ...week.days.map((d) => d.minutes))
  const today = minutesOn(sessions, dateKey(now))
  const recent = sessions.filter((s) => s.endedAt !== undefined).sort((a, b) => b.startedAt - a.startedAt).slice(0, 5)

  const start = async () => {
    const task = tasks.find((t) => t.id === taskId)
    try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission() } catch { /* ignorat */ }
    await focus.start({ plannedMin: minutes, taskId: task?.id, label: task?.title })
  }

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <h1 className="hud-title glow text-xl">Focus</h1>

      <motion.div className="hud-panel mt-4 p-5" layout>
        {active ? (
          <>
            <Ring fraction={remaining / (active.plannedMin * 60000)}>
              <p className="font-hud text-6xl font-semibold tabular-nums text-cyan glow">{formatClock(remaining)}</p>
              <p className="mt-1 max-w-40 truncate text-center text-sm text-muted">{active.label}</p>
            </Ring>
            <div className="mt-4 flex gap-2">
              <button className={`${btnGhostCls} flex-1`} onClick={() => void focus.remove(active.id)}>Renunță</button>
              <button className={`${btnCls} flex-1`} onClick={() => void focus.finish(active.id, false)}>Oprește</button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <Ring fraction={1}>
              <p className="font-hud text-6xl font-semibold tabular-nums text-cyan glow">{formatClock(minutes * 60000)}</p>
              <p className="mt-1 text-sm text-muted">gata de pornire</p>
            </Ring>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((p) => (
                <button key={p} onClick={() => setMinutes(p)} aria-pressed={minutes === p}
                  className={`rounded-lg border py-2 text-sm ${minutes === p ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>{p} min</button>
              ))}
              <input type="number" min={1} max={180} value={minutes} aria-label="Minute"
                onChange={(e) => setMinutes(Math.min(180, Math.max(1, Number(e.target.value) || 1)))} className={`${inputCls} text-center`} />
            </div>
            <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className={inputCls} aria-label="Task">
              <option value="">Fără task — focus liber</option>
              {open.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <button className={`${btnCls} w-full py-3 text-base`} onClick={() => void start()}>Pornește focus</button>
          </div>
        )}
      </motion.div>

      <div className="hud-panel mt-3 p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="hud-title text-sm">Săptămâna asta</h2>
          <span className="text-xs text-muted">azi {formatMinutes(today)}</span>
        </div>
        <div className="mt-4 flex h-32 items-end gap-2" aria-label="Minute de focus pe zile">
          {week.days.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] text-muted">{d.minutes || ''}</span>
              <motion.div className="w-full rounded-t" initial={{ height: 0 }} animate={{ height: `${(d.minutes / max) * 96}px` }}
                style={{ background: d.date === dateKey(now) ? 'var(--color-gold)' : 'var(--color-cyan)', opacity: d.minutes ? 0.85 : 0.15, minHeight: 2 }} />
              <span className={`text-xs ${d.date === dateKey(now) ? 'text-gold' : 'text-muted'}`}>{d.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div><p className="font-hud text-xl font-semibold">{formatMinutes(week.total)}</p><p className="text-[11px] text-muted">total</p></div>
          <div><p className="font-hud text-xl font-semibold">{week.sessions}</p><p className="text-[11px] text-muted">sesiuni</p></div>
          <div><p className="font-hud text-xl font-semibold">{week.completed}</p><p className="text-[11px] text-muted">duse la capăt</p></div>
        </div>
        {week.top.length > 0 && (
          <ul className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
            {week.top.map((x) => <li key={x.label} className="flex justify-between"><span className="truncate">{x.label}</span><span className="text-muted">{formatMinutes(x.minutes)}</span></li>)}
          </ul>
        )}
      </div>

      {recent.length > 0 && (
        <ul className="mt-3 space-y-2">
          {recent.map((s) => (
            <li key={s.id} className="hud-panel flex items-center justify-between px-4 py-2 text-sm">
              <span className="truncate">{s.completed ? '✓' : '◌'} {s.label}</span>
              <span className="shrink-0 text-xs text-muted">
                {new Date(s.startedAt).toLocaleDateString('ro-RO', { weekday: 'short' })} {new Date(s.startedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })} · {formatMinutes(s.durationMin)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-center text-xs text-muted">Spuneți „pornește focus 25 minute” sau „focus pe taskul …”.</p>
    </section>
  )
}
