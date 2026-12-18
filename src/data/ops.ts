import type { BaseEntity, FocusSession, HabitLog, Task } from './models'
import type { CollectionRepo, CompleteResult, FocusRepo, HabitLogsRepo, TasksRepo } from './repos'
import { nextOccurrence } from './logic/tasks'

/**
 * Logica specifică (bifare recurentă, obiceiuri, focus) scrisă O SINGURĂ DATĂ peste o colecție
 * generică — folosită și de adaptorul local (Dexie), și de cel din cloud (Firestore).
 */
export interface RawCollection<T extends BaseEntity> extends CollectionRepo<T> {
  /** toate rândurile, inclusiv cele șterse soft */
  all(): Promise<T[]>
}

export function withTaskOps(c: CollectionRepo<Task>, now: () => number): TasksRepo {
  const complete = async (id: string): Promise<CompleteResult> => {
    const cur = await c.get(id)
    if (!cur) throw new Error(`Task inexistent: ${id}`)
    const task = await c.update(id, { done: true, doneAt: now() })
    let next: Task | undefined
    if (cur.recurrence && cur.dueAt !== undefined) {
      const { id: _id, createdAt: _c, updatedAt: _u, deletedAt: _d, doneAt: _da, ...rest } = cur
      next = await c.create({
        ...rest,
        done: false,
        dueAt: nextOccurrence(cur.dueAt, cur.recurrence, now()),
        subtasks: cur.subtasks.map((s) => ({ ...s, done: false })),
      })
    }
    return { task, next }
  }
  const uncomplete = (id: string) => c.update(id, { done: false, doneAt: undefined })
  return Object.assign(c, { complete, uncomplete })
}

export function withHabitLogOps(c: RawCollection<HabitLog>): HabitLogsRepo {
  const find = async (habitId: string, date: string) => (await c.all()).filter((l) => l.habitId === habitId && l.date === date)
  const check = async (habitId: string, date: string) => {
    const rows = await find(habitId, date)
    const alive = rows.find((l) => !l.deletedAt)
    if (alive) return { log: alive, created: false }
    const dead = rows[0]
    if (dead) { await c.restore(dead.id); return { log: (await c.get(dead.id))!, created: true } }
    return { log: await c.create({ habitId, date }), created: true }
  }
  const uncheck = async (habitId: string, date: string) => {
    for (const l of await find(habitId, date)) if (!l.deletedAt) await c.remove(l.id)
  }
  return Object.assign(c, { check, uncheck })
}

export function withFocusOps(c: CollectionRepo<FocusSession>, now: () => number): FocusRepo {
  const active = async () =>
    (await c.list()).filter((s) => s.endedAt === undefined).sort((a, b) => b.startedAt - a.startedAt)[0]
  const finish = async (id: string, completed: boolean) => {
    const cur = await c.get(id)
    if (!cur) throw new Error(`Sesiune inexistentă: ${id}`)
    const end = completed ? cur.startedAt + cur.plannedMin * 60000 : Math.min(now(), cur.startedAt + cur.plannedMin * 60000)
    const durationMin = Math.max(0, Math.round((end - cur.startedAt) / 60000))
    return c.update(id, { endedAt: end, durationMin, completed })
  }
  const start = async (input: { plannedMin: number; taskId?: string; label?: string }) => {
    const cur = await active()
    if (cur) await finish(cur.id, false)
    return c.create({
      taskId: input.taskId, label: input.label || 'Focus', startedAt: now(), plannedMin: input.plannedMin, durationMin: 0, completed: false,
    })
  }
  return Object.assign(c, { active, start, finish })
}
