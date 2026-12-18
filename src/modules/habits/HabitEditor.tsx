import { useState, type FormEvent } from 'react'
import type { Habit } from '../../data/models'
import { useRepos } from '../../data'
import { btnCls, btnGhostCls, inputCls, Modal } from '../../ui/Modal'
import { PROJECT_COLORS } from '../projects/ProjectEditor'

const ICONS = ['💪', '📚', '💧', '🧘', '🏃', '🛏️', '🥗', '🦷', '🎸', '💻', '🖨️', '✍️', '🚭', '🌅']
/** Luni → duminică (valori getDay) */
export const WEEK = [[1, 'L'], [2, 'Ma'], [3, 'Mi'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']] as const

export function HabitEditor({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { habits } = useRepos()
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState(habit?.icon ?? ICONS[0]!)
  const [color, setColor] = useState(habit?.color ?? PROJECT_COLORS[0]!)
  const [days, setDays] = useState<number[]>(habit?.targetDays ?? [0, 1, 2, 3, 4, 5, 6])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !days.length) return
    const data = { name: name.trim(), icon, color, targetDays: [...days].sort() }
    if (habit) await habits.update(habit.id, data)
    else await habits.create({ ...data, archived: false })
    onClose()
  }
  const toggleDay = (d: number) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))

  return (
    <Modal title={habit ? 'Editează obiceiul' : 'Obicei nou'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Sport, Citit, Apă" className={inputCls} />
        <div>
          <p className="mb-1 text-xs text-muted">Iconiță</p>
          <div className="flex flex-wrap gap-1">
            {ICONS.map((i) => (
              <button type="button" key={i} onClick={() => setIcon(i)} aria-pressed={icon === i}
                className={`h-10 w-10 rounded-lg border text-xl ${icon === i ? 'border-cyan bg-cyan/10' : 'border-line'}`}>{i}</button>
            ))}
          </div>
        </div>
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
          <p className="mb-1 text-xs text-muted">Zile</p>
          <div className="grid grid-cols-7 gap-1">
            {WEEK.map(([d, l]) => (
              <button type="button" key={d} onClick={() => toggleDay(d)} aria-pressed={days.includes(d)}
                className={`rounded-lg border py-2 text-xs ${days.includes(d) ? 'border-cyan bg-cyan/10 text-cyan' : 'border-line text-muted'}`}>{l}</button>
            ))}
          </div>
          {!days.length && <p className="mt-1 text-xs text-alert">Alegeți cel puțin o zi.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {habit && (
            <>
              <button type="button" className="rounded-lg border border-alert/50 px-3 text-sm text-alert"
                onClick={async () => { await habits.remove(habit.id); onClose() }}>Șterge</button>
              <button type="button" className={btnGhostCls}
                onClick={async () => { await habits.update(habit.id, { archived: !habit.archived }); onClose() }}>
                {habit.archived ? 'Reactivează' : 'Arhivează'}
              </button>
            </>
          )}
          <button type="button" onClick={onClose} className={`${btnGhostCls} flex-1`}>Renunță</button>
          <button type="submit" className={`${btnCls} flex-1`}>Salvează</button>
        </div>
      </form>
    </Modal>
  )
}
