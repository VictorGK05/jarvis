import { describe, expect, it } from 'vitest'
import { createExecutor } from '../executor'
import { createLocalRepos } from '../../data/local'
import { JarvisDB } from '../../data/local/db'
import { AiError, type AiResult } from '../../ai'

const NOW = new Date(2026, 11, 18, 10, 0).getTime()
let n = 0
function setup(answer?: (text: string) => Promise<AiResult>) {
  const repos = createLocalRepos(new JarvisDB(`ai-${n++}`), () => NOW)
  const calls: string[] = []
  const ask = answer && ((t: string) => { calls.push(t); return answer(t) })
  return { repos, calls, brain: createExecutor(repos, { now: () => NOW, rng: () => 0, ai: () => ask }) }
}

describe('executor + mod AI', () => {
  it('comenzile înțelese NU ajung la AI', async () => {
    const { brain, calls } = setup(async () => ({ kind: 'answer', answer: 'x' }))
    const r = await brain.handle('adaugă task cumpără filament mâine la 5')
    expect(calls).toHaveLength(0)
    expect(r.ai).toBeUndefined()
  })

  it('fără AI: comportamentul vechi (sugestii)', async () => {
    const { brain } = setup()
    const r = await brain.handle('xyzzy plumbus')
    expect(r.suggestions?.length).toBeGreaterThan(0)
    expect(r.ai).toBeUndefined()
  })

  it('comandă rescrisă de AI → executată de parser', async () => {
    const { brain, repos } = setup(async () => ({ kind: 'command', command: 'adaugă task sun la bancă mâine' }))
    const r = await brain.handle('ar trebui neapărat să nu uit de telefonul ăla la bancă')
    expect(r.ai).toBe(true)
    const tasks = await repos.tasks.list()
    expect(tasks.map((t) => t.title)).toContain('Sun la bancă')
  })

  it('comandă rescrisă tot neînțeleasă → fără buclă, răspuns obișnuit', async () => {
    const { brain, calls } = setup(async () => ({ kind: 'command', command: 'blabla nimic' }))
    const r = await brain.handle('qwerty asdf')
    expect(calls).toHaveLength(1)
    expect(r.ai).toBeUndefined()
  })

  it('întrebare generală → răspunsul AI', async () => {
    const { brain } = setup(async () => ({ kind: 'answer', answer: 'PLA se usucă la 45 °C, domnule.' }))
    expect(await brain.handle('la ce temperatură usuc filamentul PLA?')).toMatchObject({ ai: true, text: 'PLA se usucă la 45 °C, domnule.' })
  })

  it('design liber fără șablon → AI alege șablonul și parametrii; „anulează” îl șterge', async () => {
    const { brain, repos } = setup(async () => ({ kind: 'design', templateId: 'cutie', name: 'Cutie pentru șuruburi', material: 'PETG', params: { L: 120, W: 80, H: 30, t: 2, capac: 1 } }))
    const r = await brain.handle('vreau să fac un proiect: ceva în care să țin șuruburile din garaj')
    expect(r.ai).toBe(true)
    expect(r.navigate).toMatch(/^\/design3d\//)
    const [d] = await repos.designs.list()
    expect(d).toMatchObject({ name: 'Cutie pentru șuruburi', templateId: 'cutie', material: 'PETG' })
    expect(d!.params.L).toBe(120)
    await brain.handle('anulează')
    expect(await repos.designs.list()).toHaveLength(0)
  })

  it('AI indisponibil → răspunsul obișnuit + motivul', async () => {
    const { brain } = setup(async () => { throw new AiError('Fără internet — AI-ul nu e disponibil acum.', 'network') })
    const r = await brain.handle('xyzzy plumbus')
    expect(r.text).toMatch(/Mod AI: Fără internet/)
    expect(r.suggestions?.length).toBeGreaterThan(0)
  })
})
