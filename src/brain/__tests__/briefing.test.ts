import { describe, expect, it } from 'vitest'
import { createLocalRepos } from '../../data/local'
import { JarvisDB } from '../../data/local/db'
import { seedIfNeeded } from '../../data/seed'
import { parseOpenMeteo } from '../../services/weather'
import { SAMPLE } from '../../services/__tests__/sample'
import { briefingDue, buildBriefing } from '../briefing'
import { createExecutor } from '../executor'

const NOW = new Date(2026, 11, 14, 8, 0).getTime() // luni, ziua din SAMPLE
let n = 0

describe('briefing', () => {
  it('zi goală: fără vreme, fără taskuri', async () => {
    const repos = createLocalRepos(new JarvisDB(`brief-${n++}`), () => NOW)
    const b = await buildBriefing(repos, NOW)
    expect(b.greeting).toBe('Bună dimineața, domnule')
    expect(b.lines.map((l) => l.title)).toEqual(['Taskuri'])
    expect(b.speech).toContain('Nimic programat azi.')
  })

  it('vreme, taskuri, restanțe, obiceiuri, focus ieri, ultimul proiect', async () => {
    let t = NOW - 86400000
    const repos = createLocalRepos(new JarvisDB(`brief-${n++}`), () => t)
    await seedIfNeeded(repos)
    const kuma = (await repos.projects.list()).find((p) => p.name === 'Kuma')!
    await repos.projects.update(kuma.id, { lastOpenedAt: t })
    const base = { notes: '', priority: 2 as const, subtasks: [], done: false }
    await repos.tasks.create({ ...base, title: 'Sun la bancă', dueAt: new Date(2026, 11, 14, 17).getTime(), hasTime: true })
    await repos.tasks.create({ ...base, title: 'Comandă cutii', dueAt: new Date(2026, 11, 12).getTime(), hasTime: false, projectId: kuma.id })
    const sport = await repos.habits.create({ name: 'Sport', icon: '💪', color: '#fff', targetDays: [0, 1, 2, 3, 4, 5, 6], archived: false })
    await repos.habitLogs.check(sport.id, '2026-12-12')
    await repos.habitLogs.check(sport.id, '2026-12-13')
    const s = await repos.focus.start({ plannedMin: 25, label: 'Roblox' })
    await repos.focus.finish(s.id, true)
    t = NOW
    const b = await buildBriefing(repos, NOW, parseOpenMeteo(SAMPLE, NOW))
    const byTitle = Object.fromEntries(b.lines.map((l) => [l.title, l.text]))
    expect(byTitle.Vreme).toMatch(/^înnorat, între -2 și 4 de grade/)
    expect(byTitle.Taskuri).toBe('Un task azi: Sun la bancă (17:00). Un task restant: Comandă cutii.')
    expect(byTitle.Obiceiuri).toBe('De bifat azi: Sport. Cea mai lungă serie: Sport, 2 zile.')
    expect(byTitle.Focus).toBe('Ieri: 25 min de focus.')
    expect(byTitle.Proiect).toBe('Ultima dată ați lucrat la Kuma — mai sunt 1 task.')
    expect(b.speech).toMatch(/^Bună dimineața, domnule\. Astăzi e luni, 14 decembrie/)
  })

  it('apare la prima deschidere din zi, după ora setată', () => {
    expect(briefingDue(undefined, 7, NOW)).toBe(true)
    expect(briefingDue('2026-12-14', 7, NOW)).toBe(false)
    expect(briefingDue('2026-12-13', 9, NOW)).toBe(false)
  })

  it('comanda „briefing” răspunde și marchează ziua', async () => {
    const repos = createLocalRepos(new JarvisDB(`brief-${n++}`), () => NOW)
    const brain = createExecutor(repos, { now: () => NOW, weather: async () => parseOpenMeteo(SAMPLE, NOW) })
    expect((await brain.handle('briefing')).text).toContain('Vremea: înnorat')
    expect((await repos.settings.get()).lastBriefingDate).toBe('2026-12-14')
    const off = createExecutor(repos, { now: () => NOW, weather: async () => { throw new Error('offline') } })
    expect((await off.handle('raportul zilei')).text).toContain('Nimic programat azi')
  })
})
