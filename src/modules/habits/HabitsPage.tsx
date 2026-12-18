import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useLive, useRepos } from '../../data'
import type { Habit, HabitLog } from '../../data/models'
import { bestStreak, completionRate, currentStreak, dateKey, heatmap, isTargetDay } from '../../data/logic/habits'
import { Icon } from '../../ui/Icon'
import { HabitEditor, WEEK } from './HabitEditor'

function Heatmap({ habit, logs, now }: { habit: Habit; logs: HabitLog[]; now: number }) {
  const cols = heatmap(habit, logs, now, 16)
  return (
    <div className="flex gap-[3px] overflow-x-auto" aria-label="Istoric 16 săptămâni">
      {cols.map((week, i) => (
        <div key={i} className="flex flex-col gap-[3px]">
          {week.map((c) => (
            <div key={c.date} title={c.date} className="h-3 w-3 rounded-[3px]"
              style={{
                background: c.future ? 'transparent' : c.done ? habit.color : c.target ? 'rgba(14,58,74,0.7)' : 'rgba(14,58,74,0.25)',
                boxShadow: c.done ? `0 0 4px ${habit.color}` : undefined,
                outline: c.date === dateKey(now) ? '1px solid var(--color-text)' : undefined,
              }} />
          ))}
        </div>
      ))}
    </div>
  )
}

export default function HabitsPage() {
  const { habitLogs } = useRepos()
  const habits = useLive<Habit[]>((r) => r.habits)
  const logs = useLive<HabitLog[]>((r) => r.habitLogs) ?? []
  const [editing, setEditing] = useState<Habit | 'new'>()
  const [open, setOpen] = useState<string>()
  const [showArchived, setShowArchived] = useState(false)
  const now = Date.now()
  const today = dateKey(now)

  const active = (habits ?? []).filter((h) => !h.archived).sort((a, b) => a.createdAt - b.createdAt)
  const archived = (habits ?? []).filter((h) => h.archived)
  const isDone = (h: Habit) => logs.some((l) => l.habitId === h.id && l.date === today)
  const dueNow = active.filter((h) => isTargetDay(h, now))
  const doneCount = dueNow.filter(isDone).length

  const toggle = (h: Habit) => (isDone(h) ? habitLogs.uncheck(h.id, today) : habitLogs.check(h.id, today))

  const row = (h: Habit) => {
    const done = isDone(h)
    const due = isTargetDay(h, now)
    const streak = currentStreak(h, logs, now)
    return (
      <motion.li key={h.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className={`hud-panel p-3 ${h.archived ? 'opacity-50' : ''}`} style={{ borderLeft: `3px solid ${h.color}` }}>
        <div className="flex items-center gap-3">
          <button onClick={() => void toggle(h)} aria-pressed={done} aria-label={`${done ? 'Debifează' : 'Bifează'} ${h.name}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-xl transition"
            style={{ borderColor: done ? h.color : 'var(--color-line)', background: done ? `${h.color}33` : 'transparent', boxShadow: done ? `0 0 12px ${h.color}` : undefined }}>
            {done ? <Icon name="check" className="h-5 w-5" /> : h.icon}
          </button>
          <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === h.id ? undefined : h.id)}>
            <p className="truncate font-hud text-lg font-semibold leading-tight">{h.icon} {h.name}</p>
            <p className="text-xs text-muted">
              {due ? (done ? 'Făcut azi' : 'De făcut azi') : 'Liber azi'} · {h.targetDays.length === 7 ? 'zilnic' : WEEK.filter(([d]) => h.targetDays.includes(d)).map(([, l]) => l).join(' ')}
            </p>
          </button>
          <div className="text-right">
            <p className="font-hud text-xl font-semibold" style={{ color: streak ? 'var(--color-gold)' : 'var(--color-muted)' }}>🔥 {streak}</p>
            <p className="text-[10px] text-muted">serie</p>
          </div>
        </div>
        <AnimatePresence>
          {open === h.id && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 border-t border-line pt-3">
                <Heatmap habit={h} logs={logs} now={now} />
                <div className="mt-3 flex items-center gap-4 text-xs text-muted">
                  <span>Record: <b className="text-text">{bestStreak(h, logs)}</b> {bestStreak(h, logs) === 1 ? 'zi' : 'zile'}</span>
                  <span>30 zile: <b className="text-text">{completionRate(h, logs, now)}%</b></span>
                  <button onClick={() => setEditing(h)} className="ml-auto flex items-center gap-1 text-cyan"><Icon name="edit" className="h-4 w-4" /> Editează</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.li>
    )
  }

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="hud-title glow text-xl">Obiceiuri</h1>
        <button onClick={() => setEditing('new')} className="flex items-center gap-1 rounded-lg border border-cyan/50 bg-cyan/10 px-3 py-2 text-sm text-cyan">
          <Icon name="plus" className="h-4 w-4" /> Obicei nou
        </button>
      </div>

      {dueNow.length > 0 && (
        <div className="mt-3 flex items-center gap-3 text-sm">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/60">
            <motion.div className="h-full rounded-full bg-cyan" style={{ boxShadow: '0 0 8px var(--color-cyan)' }}
              animate={{ width: `${(doneCount / dueNow.length) * 100}%` }} />
          </div>
          <span className="text-muted">{doneCount}/{dueNow.length} azi</span>
        </div>
      )}

      <ul className="mt-4 space-y-3">{active.map(row)}</ul>
      {habits?.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">Niciun obicei încă. Începeți cu unul mic — „Apă”, „Citit 10 minute”.</p>
      )}
      {archived.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowArchived((x) => !x)} className="text-xs text-muted">{showArchived ? '▾' : '▸'} Arhivate ({archived.length})</button>
          {showArchived && <ul className="mt-2 space-y-3">{archived.map(row)}</ul>}
        </div>
      )}
      <p className="mt-6 text-center text-xs text-muted">Spuneți „bifează obiceiul sport” sau „am făcut sport”.</p>

      <AnimatePresence>{editing && <HabitEditor habit={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}</AnimatePresence>
    </section>
  )
}
