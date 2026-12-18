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

describe('executor — obiceiuri', () => {
  it('bifează obiceiul, serie, deja bifat, anulează, „am făcut sport”', async () => {
    const { repos, brain } = await setup()
    expect((await brain.handle('bifează obiceiul sport')).text).toMatch(/niciun obicei/)
    const sport = await repos.habits.create({ name: 'Sport', icon: '💪', color: '#00e5ff', targetDays: [0, 1, 2, 3, 4, 5, 6], archived: false })
    await repos.habits.create({ name: 'Citit', icon: '📚', color: '#ffb627', targetDays: [0, 1, 2, 3, 4, 5, 6], archived: false })
    await repos.habitLogs.check(sport.id, '2026-12-13')
    const r = await brain.handle('bifează obiceiul sport')
    expect(r.text).toContain('Serie: 2 zile')
    expect(r.text).toContain('Mai rămân azi: Citit')
    expect((await brain.handle('bifeaza obiceiul sport')).text).toMatch(/deja bifat/)
    await brain.handle('anulează')
    expect((await repos.habitLogs.list()).filter((l) => l.date === '2026-12-14')).toHaveLength(0)
    expect((await brain.handle('am făcut sport')).text).toContain('Sport')
    expect((await brain.handle('am terminat cu citit')).text).toContain('Toate obiceiurile de azi')
  })
})

describe('executor — focus', () => {
  it('pornește focus pe task, oprește, anulează', async () => {
    let t = NOW
    const repos = createLocalRepos(new JarvisDB(`exec-f-${n++}`), () => t)
    const brain = createExecutor(repos, { now: () => t, rng: () => 0 })
    expect((await brain.handle('oprește focusul')).text).toMatch(/Nu rulează/)
    await brain.handle('adaugă task scriptul razei')
    const r = await brain.handle('începe focus pe taskul scriptul razei')
    expect(r.text).toContain('25 minute pe „Scriptul razei”')
    expect(r.navigate).toBe('/focus')
    const s = (await repos.focus.active())!
    expect(s.taskId).toBe((await repos.tasks.list())[0]!.id)
    t += 12 * 60000
    expect((await brain.handle('oprește focusul')).text).toMatch(/după 12 min\. Azi: 12 min/)
    await brain.handle('pornește pomodoro de 50 de minute')
    expect((await repos.focus.active())!.plannedMin).toBe(50)
    await brain.handle('anulează')
    expect(await repos.focus.active()).toBeUndefined()
  })
})

describe('executor — design 3D', () => {
  it('creează design din descriere; necunoscut → sugestii; anulează', async () => {
    const { repos, brain } = await setup()
    const r = await brain.handle('vreau să fac un design 3D pentru un suport de telefon')
    expect(r.text).toMatch(/^Suport telefon creat: .* mm, PETG, ~\d+ g/)
    const [d] = await repos.designs.list()
    expect(d!.templateId).toBe('suport-telefon')
    expect(r.navigate).toBe(`/design3d/${d!.id}`)
    const u = await brain.handle('vreau un model 3d pentru o navă spațială')
    expect(u.suggestions).toHaveLength(3)
    await brain.handle('anulează')
    expect(await repos.designs.list()).toHaveLength(0)
  })
})

describe('executor — modificări design 3D', () => {
  it('modifică designul curent, material, info, export, anulează', async () => {
    const { repos, brain } = await setup()
    expect((await brain.handle('mai înalt cu 2 cm')).text).toMatch(/niciun design/)
    await brain.handle('design 3D cutie')
    let r = await brain.handle('mai înaltă cu 2 cm')
    expect(r.text).toMatch(/^Înălțime: 40 mm → 60 mm\. Acum: 80 × 60 × 60 mm/)
    r = await brain.handle('lățimea 80 mm și pereți de 3 mm')
    expect(r.text).toContain('Lățime: 60 mm → 80 mm; Perete: 2 mm → 3 mm')
    r = await brain.handle('adaugă capac')
    expect(r.text).toContain('Capac: nu → da')
    r = await brain.handle('înălțimea 2 metri')
    expect(r.text).toContain('(limita șablonului)')
    r = await brain.handle('unghiul 70 de grade')
    expect(r.text).toMatch(/Cutie nu are „unghiul”/)
    r = await brain.handle('fă-l din PETG')
    expect(r.text).toMatch(/^Gata, PETG\. Duză 230–250/)
    expect((await brain.handle('cât cântărește')).text).toMatch(/cântărește cam \d+ g în PETG/)
    expect((await brain.handle('rotunjește colțurile')).text).toMatch(/colțuri rotunjite/)
    const ex = await brain.handle('exportă STL')
    expect(ex.download?.filename).toBe('cutie.stl')
    expect(ex.download!.data.byteLength).toBeGreaterThan(84)
    await brain.handle('anulează') // material
    await brain.handle('anulează') // înălțime 2 m
    const d = (await repos.designs.list())[0]!
    expect(d.material).toBe('PLA')
    expect(d.params).toMatchObject({ H: 60, W: 80, t: 3, capac: 1 })
  })

  it('designul curent = ultimul deschis; pe dublu', async () => {
    const { repos, brain } = await setup()
    await brain.handle('design 3D cutie')
    await brain.handle('design 3D distanțier')
    const box = (await repos.designs.list()).find((x) => x.templateId === 'cutie')!
    await repos.designs.update(box.id, { openedAt: NOW + 1000 })
    const r = await brain.handle('pune-l pe dublu')
    expect(r.text).toContain('Lungime: 80 mm → 160 mm')
    expect(r.navigate).toBe(`/design3d/${box.id}`)
  })
})

describe('executor — setări', () => {
  it('prețul filamentului din setări schimbă costul; adresarea „Vic”', async () => {
    const { repos, brain } = await setup()
    await brain.handle('design 3D cutie')
    const before = (await brain.handle('cât costă printul')).text
    await repos.settings.update({ filamentPrices: { PLA: 200 }, addressAs: 'Vic' })
    const after = (await brain.handle('cât costă printul')).text
    const lei = (t: string) => Number(/(\d+,\d+) lei/.exec(t)![1]!.replace(',', '.'))
    expect(lei(after)).toBeCloseTo(lei(before) * 2, 1)
    expect((await brain.handle('cât durează')).text).toContain(', Vic.')
  })
})

describe('executor — căutare', () => {
  it('găsește și deschide pagina de căutare', async () => {
    const { brain } = await setup()
    await brain.handle('adaugă task cumpără filament')
    const r = await brain.handle('caută filament')
    expect(r.text).toMatch(/^Un rezultat pentru „filament”: „Cumpără filament” \(taskuri\)/)
    expect(r.navigate).toBe('/cautare?q=filament')
    expect((await brain.handle('caută zeppelin')).text).toMatch(/Nu am găsit/)
  })
})

describe('executor — continuă de unde ai rămas', () => {
  it('ultimul context concret, cu dispozitivul', async () => {
    const { repos, brain } = await setup()
    expect((await brain.handle('unde am rămas')).text).toMatch(/nimic de reluat/)
    await repos.devices.create({ name: 'PC (Windows)', kind: 'pc', platform: 'Windows · Chrome', lastSeenAt: NOW - 2 * 3600000,
      lastContext: { type: 'note', id: 'n1', label: 'Idei Roblox', path: '/notite/n1' } })
    const r = await brain.handle('continuă de unde am rămas')
    expect(r.text).toBe('Ați rămas la notița „Idei Roblox” pe PC (Windows), acum 2 ore. Deschid.')
    expect(r.navigate).toBe('/notite/n1')
  })
})

describe('urmărire dispozitiv', () => {
  it('înregistrare o singură dată + context din rută', async () => {
    const { ensureDevice, contextFor } = await import('../../app/deviceTracker')
    const { repos } = await setup()
    const ua = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/131.0 Mobile Safari/537.36'
    const [a, b] = await Promise.all([ensureDevice(repos, ua, 5), ensureDevice(repos, ua, 5)])
    expect(a).toBe(b)
    expect(await repos.devices.list()).toHaveLength(1)
    expect((await repos.devices.get(a))!.kind).toBe('telefon')
    const kuma = (await repos.projects.list()).find((p) => p.name === 'Kuma')!
    expect(await contextFor(repos, `/proiecte/${kuma.id}`)).toEqual({ module: 'projects', context: { type: 'project', id: kuma.id, label: 'Kuma', path: `/proiecte/${kuma.id}` } })
    expect(await contextFor(repos, '/taskuri')).toEqual({ module: 'tasks' })
  })
})

describe('executor — backup', () => {
  it('„fă un backup” descarcă JSON valid și notează data', async () => {
    const { repos, brain } = await setup()
    await brain.handle('adaugă task test backup')
    const r = await brain.handle('fă un backup')
    expect(r.text).toMatch(/^Backup gata: 1 task, 0 notițe, 3 proiecte/)
    expect(r.download?.filename).toBe('jarvis-backup-2026-12-14.json')
    const json = JSON.parse(new TextDecoder().decode(r.download!.data))
    expect(json.format).toBe('jarvis-backup')
    expect((await repos.settings.get()).lastBackupAt).toBe(NOW)
  })
})
