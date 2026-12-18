import { describe, expect, it } from 'vitest'
import { createLocalRepos } from '../local'
import { JarvisDB } from '../local/db'
import { seedIfNeeded } from '../seed'
import { backupFilename, backupSummary, mergeRows, parseBackup } from '../logic/backup'

let n = 0
async function repos(t0 = 1000) {
  let t = t0
  const r = createLocalRepos(new JarvisDB(`backup-${n++}`), () => t)
  await seedIfNeeded(r)
  return { r, tick: (ms = 1000) => (t += ms) }
}
const base = { notes: '', priority: 2 as const, hasTime: false, subtasks: [], done: false }

describe('backup', () => {
  it('export → JSON → import pe alt dispozitiv (gol): totul identic, inclusiv șterse soft', async () => {
    const { r } = await repos()
    const a = await r.tasks.create({ ...base, title: 'A' })
    const b = await r.tasks.create({ ...base, title: 'B' })
    await r.tasks.remove(b.id)
    await r.notes.create({ title: 'Notă', body: 'x', tags: ['t'], pinned: true })
    await r.settings.update({ displayName: 'Victor' })
    const json = JSON.stringify(await r.backup.exportAll())
    const parsed = parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(backupSummary(parsed.backup)).toMatchObject({ tasks: 1, notes: 1, projects: 3 })

    const { r: other } = await repos(5000)
    await other.backup.importAll(parsed.backup, 'replace')
    expect((await other.tasks.list()).map((x) => x.id)).toEqual([a.id])
    expect((await other.tasks.get(b.id))).toBeUndefined()
    expect((await other.projects.list())).toHaveLength(3)
    expect((await other.settings.get()).displayName).toBe('Victor')
  })

  it('îmbinare: ultima modificare câștigă', async () => {
    const { r, tick } = await repos()
    const t = await r.tasks.create({ ...base, title: 'Vechi' })
    const snap = await r.backup.exportAll()
    tick(); await r.tasks.update(t.id, { title: 'Nou local' })
    const s = await r.backup.importAll(snap, 'merge')
    expect((await r.tasks.get(t.id))!.title).toBe('Nou local')
    expect(s.added).toBe(0)
    expect(s.updated).toBe(0)
    // backup mai nou decât local → se aplică
    snap.data.tasks = [{ ...(await r.tasks.get(t.id))!, title: 'Din backup', updatedAt: 999999 } as never]
    await r.backup.importAll(snap, 'merge')
    expect((await r.tasks.get(t.id))!.title).toBe('Din backup')
  })

  it('mergeRows: statistici', () => {
    const e = [{ id: 'a', createdAt: 0, updatedAt: 5 }, { id: 'b', createdAt: 0, updatedAt: 5 }]
    const i = [{ id: 'a', createdAt: 0, updatedAt: 9 }, { id: 'b', createdAt: 0, updatedAt: 1 }, { id: 'c', createdAt: 0, updatedAt: 1 }]
    const m = mergeRows(e, i)
    expect(m.stats).toEqual({ added: 1, updated: 1, skipped: 1 })
    expect(m.write.map((x) => x.id)).toEqual(['a', 'c'])
  })

  it('fișiere invalide → mesaje clare', () => {
    expect(parseBackup('nu e json')).toEqual({ ok: false, error: 'Fișierul nu e JSON valid.' })
    expect(parseBackup('{"a":1}')).toMatchObject({ ok: false, error: 'Nu e un backup J.A.R.V.I.S.' })
    expect(parseBackup('{"format":"jarvis-backup","version":99,"data":{}}')).toMatchObject({ ok: false, error: expect.stringMatching(/versiune mai nouă/) })
    expect(parseBackup('{"format":"jarvis-backup","version":1,"data":{"tasks":[{"id":"x"}]}}')).toMatchObject({ ok: false, error: expect.stringMatching(/tasks.*incomplet/) })
    expect(parseBackup('{"format":"jarvis-backup","version":1,"data":{}}').ok).toBe(true)
  })

  it('ștergere totală; proiectele inițiale nu reapar', async () => {
    const { r } = await repos()
    await r.backup.clearAll()
    await seedIfNeeded(r)
    expect(await r.projects.list()).toHaveLength(0)
    expect(backupFilename(new Date(2026, 11, 18).getTime())).toBe('jarvis-backup-2026-12-18.json')
  })
})
