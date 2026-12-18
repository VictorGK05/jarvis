import { describe, expect, it } from 'vitest'
import { createExecutor } from '../executor'
import { createLocalRepos } from '../../data/local'
import { JarvisDB } from '../../data/local/db'
import { AiError, type AiResult } from '../../ai'
import { FREE_EXAMPLES } from '../../design/freeExamples'
import { newDesign } from '../../design/designs'
import { templateById } from '../../design/templates'

const NOW = new Date(2026, 11, 18, 10, 0).getTime()
let n = 0
function setup(answer?: (text: string) => Promise<AiResult>, all = false) {
  const repos = createLocalRepos(new JarvisDB(`ai-${n++}`), () => NOW)
  const calls: string[] = []
  const ask = answer && ((t: string) => { calls.push(t); return answer(t) })
  return { repos, calls, brain: createExecutor(repos, { now: () => NOW, rng: () => 0, online: () => true, ai: () => ask && { ask, all } }) }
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

  it('mod „tot prin AI”: și comenzile cunoscute trec prin AI, cu indiciul parserului', async () => {
    const repos = createLocalRepos(new JarvisDB(`ai-${n++}`), () => NOW)
    const seen: { text: string; guess?: string }[] = []
    const ask = async (text: string, c: { localGuess?: string }) => { seen.push({ text, guess: c.localGuess }); return { kind: 'command', command: 'adaugă task cumpără filament mâine' } as AiResult }
    const brain = createExecutor(repos, { now: () => NOW, rng: () => 0, online: () => true, ai: () => ({ ask, all: true }) })
    const r = await brain.handle('adauga tasc cumpara filament maine')
    expect(seen).toHaveLength(1)
    expect(seen[0]!.guess).toMatch(/task.add/)
    expect(r.ai).toBe(true)
    expect((await repos.tasks.list()).map((t) => t.title)).toEqual(['Cumpără filament'])
  })

  it('mod „tot prin AI” offline sau cu eroare: parserul local, fără mesaj de eroare', async () => {
    const repos = createLocalRepos(new JarvisDB(`ai-${n++}`), () => NOW)
    let calls = 0
    const ask = async () => { calls++; throw new AiError('Limita gratuită Gemini a fost atinsă — încercați mai târziu.', 'quota') }
    const off = createExecutor(repos, { now: () => NOW, rng: () => 0, online: () => false, ai: () => ({ ask, all: true }) })
    const r1 = await off.handle('adaugă task sun la bancă')
    expect(calls).toBe(0)
    expect(r1.text).not.toMatch(/Mod AI/)
    const on = createExecutor(repos, { now: () => NOW, rng: () => 0, online: () => true, ai: () => ({ ask, all: true }) })
    const r2 = await on.handle('ce am azi')
    expect(calls).toBe(1)
    expect(r2.text).not.toMatch(/Mod AI/)
    expect(r2.ai).toBeUndefined()
  })

  it('model liber nou de la AI → design „liber” cu parametrii lui; anulează îl șterge', async () => {
    const spec = FREE_EXAMPLES[0]!.spec
    const { brain, repos } = setup(async () => ({ kind: 'free', name: 'Matriță bilă 40', material: 'PETG', edit: false, spec: { ...spec, params: spec.params.map((p) => (p.key === 'D' ? { ...p, value: 40 } : p)) }, summary: 'Am făcut matrița.' }), true)
    const r = await brain.handle('fă-mi o matriță pentru o bilă de 4 cm')
    expect(r).toMatchObject({ ai: true, changed: true })
    expect(r.text).toMatch(/Am făcut matrița.*„Matriță bilă 40” e gata/)
    const [d] = await repos.designs.list()
    expect(d).toMatchObject({ templateId: 'liber', material: 'PETG' })
    expect(d!.params.D).toBe(40)
    expect(d!.spec!.limits).toHaveLength(1) // regula „bila prea mare” e încălcată de chiar valorile AI → ignorată
    expect(r.navigate).toBe(`/design3d/${d!.id}`)
    await brain.execute({ intent: 'undo' })
    expect(await repos.designs.list()).toHaveLength(0)
  })

  it('modificare prin chat: AI primește designul curent și îl înlocuiește (cu versiune + anulare)', async () => {
    const seen: unknown[] = []
    const repos = createLocalRepos(new JarvisDB(`ai-${n++}`), () => NOW)
    const plate = FREE_EXAMPLES[1]!.spec
    const ask = async (_t: string, ctx: { design?: unknown }) => { seen.push(ctx.design); return { kind: 'free', name: '', material: 'PLA', edit: true, spec: plate, summary: 'Am transformat-o în placă cu găuri.' } as AiResult }
    const brain = createExecutor(repos, { now: () => NOW, rng: () => 0, online: () => true, ai: () => ({ ask, all: true }) })
    const box = await repos.designs.create(newDesign(templateById('cutie')!))
    const r = await brain.handle('adaugă 4 găuri de 5 mm în fund')
    expect(seen[0]).toMatchObject({ name: box.name, template: expect.any(String) })
    expect(r).toMatchObject({ ai: true, navigate: `/design3d/${box.id}` })
    let d = (await repos.designs.get(box.id))!
    expect(d.templateId).toBe('liber')
    expect(d.versions.at(-1)).toMatchObject({ templateId: 'cutie' })
    await brain.execute({ intent: 'undo' })
    d = (await repos.designs.get(box.id))!
    expect(d.templateId).toBe('cutie')
  })

  it('model liber invalid → mesaj clar, nimic creat', async () => {
    const { brain, repos } = setup(async () => ({ kind: 'free', name: 'X', material: 'PLA', edit: false, spec: { parts: [{ op: 'sub', shape: 'box', w: '1', d: '1', h: '1' }] }, summary: '' }), true)
    const r = await brain.handle('fă ceva ciudat xyzzy')
    expect(r.text).toMatch(/nu se poate construi/)
    expect(await repos.designs.list()).toHaveLength(0)
  })
})
