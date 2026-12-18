import { describe, expect, it } from 'vitest'
import { createLocalRepos } from '../../data/local'
import { JarvisDB } from '../../data/local/db'
import { seedIfNeeded } from '../../data/seed'
import { createExecutor } from '../executor'

const NOW = new Date(2026, 11, 14, 10, 0).getTime()
let n = 0
async function setup() {
  const repos = createLocalRepos(new JarvisDB(`exec-${n++}`), () => NOW)
  await seedIfNeeded(repos)
  return { repos, brain: createExecutor(repos, { now: () => NOW, rng: () => 0 }) }
}

describe('executor', () => {
  it('adaugă task cu termen și îl listează azi/mâine', async () => {
    const { repos, brain } = await setup()
    const r = await brain.handle('adaugă task cumpără filament mâine la 5')
    expect(r.text).toContain('Cumpără filament')
    expect(r.text).toContain('mâine 17:00')
    const [t] = await repos.tasks.list()
    expect(t!.dueAt).toBe(new Date(2026, 11, 15, 17).getTime())
    expect((await brain.handle('ce am mâine')).text).toContain('Cumpără filament')
    expect((await brain.handle('ce am azi')).text).toMatch(/Nimic|liber|goală/)
  })

  it('bifează fuzzy și anulează', async () => {
    const { repos, brain } = await setup()
    await brain.handle('adaugă task sun la bancă')
    expect((await brain.handle('bifeaza sun la banca')).text).toContain('Sun la bancă')
    expect((await repos.tasks.list())[0]!.done).toBe(true)
    await brain.handle('anulează')
    expect((await repos.tasks.list())[0]!.done).toBe(false)
  })

  it('șterge și restaurează', async () => {
    const { repos, brain } = await setup()
    await brain.handle('adaugă task iau pâine')
    await brain.handle('șterge taskul pâine')
    expect(await repos.tasks.list()).toHaveLength(0)
    await brain.handle('anulează')
    expect(await repos.tasks.list()).toHaveLength(1)
  })

  it('anulează adăugarea; apoi nimic de anulat', async () => {
    const { repos, brain } = await setup()
    await brain.handle('adaugă task test')
    await brain.handle('anulează')
    expect(await repos.tasks.list()).toHaveLength(0)
    expect((await brain.handle('anulează')).text).toMatch(/nimic|curat/i)
  })

  it('task la proiect + status proiect', async () => {
    const { repos, brain } = await setup()
    await brain.handle('adaugă la proiectul Kuma: comandă cutii')
    const kuma = (await repos.projects.list()).find((p) => p.name === 'Kuma')!
    expect((await repos.tasks.list())[0]!.projectId).toBe(kuma.id)
    const r = await brain.handle('ce mai am de făcut la kuma')
    expect(r.text).toContain('Comandă cutii')
    expect(r.navigate).toBe(`/proiecte/${kuma.id}`)
  })

  it('notează → notiță nouă cu titlu din primele cuvinte', async () => {
    const { repos, brain } = await setup()
    await brain.handle('notează idee pentru Roblox: animale care zboară')
    const [note] = await repos.notes.list()
    expect(note!.title).toBe('Idee pentru Roblox')
    expect(note!.body).toContain('animale care zboară')
  })

  it('task inexistent / ambiguu', async () => {
    const { brain } = await setup()
    expect((await brain.handle('bifează ceva inexistent')).text).toMatch(/găsesc|există|semene/)
    await brain.handle('adaugă task print suport A')
    await brain.handle('adaugă task print suport B')
    expect((await brain.handle('bifează print suport')).text).toMatch(/Care dintre/)
  })

  it('navigare, ajutor, necunoscut cu sugestii', async () => {
    const { brain } = await setup()
    expect((await brain.handle('deschide notițele')).navigate).toBe('/notite')
    expect((await brain.handle('ajutor')).suggestions!.length).toBeGreaterThan(2)
    expect((await brain.handle('blabla xyz')).suggestions).toHaveLength(3)
  })

  it('răspunsurile variază', async () => {
    const { repos } = await setup()
    const texts = new Set<string>()
    for (const r of [0, 0.3, 0.6, 0.9]) {
      const b = createExecutor(repos, { now: () => NOW, rng: () => r })
      texts.add((await b.handle('mersi')).text)
    }
    expect(texts.size).toBeGreaterThan(2)
  })
})

describe('executor — vreme', () => {
  it('răspunde la întrebări despre vreme din prognoză', async () => {
    const { SAMPLE } = await import('../../services/__tests__/sample')
    const { parseOpenMeteo } = await import('../../services/weather')
    const repos = createLocalRepos(new JarvisDB(`exec-w-${n++}`), () => NOW)
    const brain = createExecutor(repos, { now: () => NOW, rng: () => 0, weather: async () => parseOpenMeteo(SAMPLE, NOW) })
    expect((await brain.handle('va ploua mâine?')).text).toMatch(/^Da, domnule, mâine/)
    expect((await brain.handle('cum e vremea')).text).toContain('Acum în Roman')
    const off = createExecutor(repos, { now: () => NOW, weather: async () => { throw new Error('x') } })
    expect((await off.handle('cum e vremea')).text).toMatch(/internet/)
  })
})
