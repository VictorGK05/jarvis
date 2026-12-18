import type { Repos } from '../data/repos'
import type { Task } from '../data/models'
import { endOfDay, filterTasks, projectProgress, sortTasks, startOfDay } from '../data/logic/tasks'
import { formatDue, pl } from '../lib/format'
export { pl }
import { KIND_LABEL, searchAll } from '../data/logic/search'
import { backupFilename, backupSummary } from '../data/logic/backup'
import { currentStreak, dateKey, dueToday } from '../data/logic/habits'
import { formatMinutes, minutesOn, remainingMs } from '../data/logic/focus'
import { greetingFor, formatDateRo } from '../lib/greeting'
import { bestMatch } from './match'
import { EXAMPLES, parse } from './parser'
import { pick, R, type Rng } from './responses'
import type { Command, ModuleTarget } from './types'
import { buildBriefing } from './briefing'
import { matchTemplate } from '../design/match'
import { newDesign } from '../design/designs'
import { estimate, formatDuration } from '../design/estimate'
import { applyChanges, describeLine } from '../design/apply'
import { freeSpec, newFreeDesign, prepareDesign, templateFor, withVersion } from '../design/designs'
import { FREE_TEMPLATE_ID, SpecError, specDefaults, validateSpec } from '../design/free'
import { loadCsg } from '../design/csg'
import { templateById } from '../design/templates'
import { MATERIALS, type MaterialId } from '../design/materials'
import { meshOf, toSTL } from '../design/geometry'
import { slug } from '../lib/download'
import { ago, contextPhrase, getDeviceId, resumeTarget } from '../lib/device'
import type { Design3D } from '../data/models'
import { getForecast, weatherReply, type Forecast } from '../services/weather'
import type { Asker } from '../ai'
import type { Template } from '../design/templates'

/** Răspunsul lui Jarvis la o comandă. */
export interface Reply {
  text: string
  /** rută de deschis (ex. „/notite”) */
  navigate?: string
  suggestions?: string[]
  /** comanda a modificat date (pt. animații/sunete) */
  changed?: boolean
  /** răspunsul a venit prin modul AI */
  ai?: boolean
  /** fișier de descărcat (ex. STL) */
  download?: { filename: string; mime: string; data: ArrayBuffer }
}

interface UndoEntry { label: string; run: () => Promise<void> }

const PATHS: Record<ModuleTarget, string> = {
  home: '/', tasks: '/taskuri', notes: '/notite', projects: '/proiecte', habits: '/obiceiuri', focus: '/focus',
  weather: '/vreme', design: '/design3d', search: '/cautare', devices: '/dispozitive', settings: '/setari',
}

const when = (dueAt: number | undefined, hasTime: boolean, now: number) =>
  dueAt === undefined ? '' : ` pentru ${formatDue(dueAt, hasTime, now)}`

/** Primele cuvinte ale unei notițe dictate → titlu. */
export function noteTitle(text: string): string {
  const first = text.split(/[:\n.]/)[0]!.trim()
  const words = first.split(/\s+/)
  return words.length > 7 ? `${words.slice(0, 7).join(' ')}…` : first
}

function listTitles(tasks: Task[], now: number): string {
  const shown = tasks.slice(0, 5).map((t) => (t.dueAt !== undefined && t.hasTime ? `${t.title} (${formatDue(t.dueAt, true, now).split(' ').at(-1)})` : t.title))
  const more = tasks.length > 5 ? ` și încă ${tasks.length - 5}` : ''
  return shown.join('; ') + more
}

/**
 * Executorul: Command → acțiune prin stratul de date (Repos). Ține și stiva pentru „anulează”.
 * Nu știe nimic de UI; întoarce text + eventual o rută.
 */
export interface ExecutorOptions {
  now?: () => number
  rng?: Rng
  weather?: () => Promise<Forecast>
  /** modul AI (citit la fiecare comandă, ca schimbările din Setări să se aplice imediat); undefined = oprit */
  ai?: () => Asker | undefined
  /** e online? (offline → direct parserul local, fără așteptare) */
  online?: () => boolean
}

export function createExecutor(repos: Repos, opts: ExecutorOptions = {}) {
  const now = opts.now ?? Date.now
  const weather = opts.weather ?? (() => getForecast())
  const rng = opts.rng ?? Math.random
  const undoStack: UndoEntry[] = []
  const push = (label: string, run: () => Promise<void>) => { undoStack.push({ label, run }); if (undoStack.length > 20) undoStack.shift() }

  async function addressee(): Promise<string> {
    const s = await repos.settings.get()
    return s.addressAs === 'Vic' ? s.displayName : 'domnule'
  }

  async function findTask(query: string, includeDone = false) {
    const all = await repos.tasks.list()
    const pool = includeDone ? all : all.filter((t) => !t.done)
    return bestMatch(query, pool, (t) => t.title)
  }

  async function checkHabit(habitId: string, a: string, t: number): Promise<Reply> {
    const habit = (await repos.habits.get(habitId))!
    const day = dateKey(t)
    const { log, created } = await repos.habitLogs.check(habitId, day)
    if (!created) return { text: `„${habit.name}” era deja bifat azi, ${a}.` }
    push(`bifarea obiceiului „${habit.name}”`, () => repos.habitLogs.remove(log.id))
    const logs = await repos.habitLogs.list()
    const streak = currentStreak(habit, logs, t)
    const left = dueToday(await repos.habits.list(), t).filter((h) => !logs.some((l) => l.habitId === h.id && l.date === day))
    const rest = left.length ? ` Mai rămân azi: ${left.map((h) => h.name).join(', ')}.` : ' Toate obiceiurile de azi sunt bifate.'
    return { text: pick(R.habitDone(habit.name, streak, a), rng) + rest, changed: true }
  }

  /** Designul „curent”: ultimul deschis sau creat. */
  async function currentDesign(): Promise<Design3D | undefined> {
    return (await repos.designs.list()).sort((x, y) => Math.max(y.openedAt ?? 0, y.createdAt) - Math.max(x.openedAt ?? 0, x.createdAt))[0]
  }

  async function createDesign(t: Template, over: { name?: string; params?: Record<string, number>; material?: string } = {}): Promise<Reply> {
    const base = newDesign(t, over.name)
    const d = await repos.designs.create({ ...base, params: { ...base.params, ...over.params }, material: over.material ?? base.material })
    push(`designul „${d.name}”`, () => repos.designs.remove(d.id))
    const e = estimate(t, d.params, d.material as never, d.infill)
    const size = e.size.map((x) => Math.round(x)).join(' × ')
    const label = d.name === t.name ? t.name : `„${d.name}” (${t.name.toLowerCase()})`
    return {
      text: `${label} creat: ${size} mm, ${d.material}, ~${Math.round(e.grams)} g, ${formatDuration(e.minutes)} de print. Spuneți-mi ce modific.`,
      navigate: `/design3d/${d.id}`, changed: true,
    }
  }

  /** Model liber de la AI: design nou sau înlocuirea designului curent (edit). */
  async function applyFree(r: { name: string; material: string; edit: boolean; spec: unknown; summary: string }, cur: Design3D | undefined): Promise<Reply> {
    await loadCsg()
    let spec
    try { spec = validateSpec(r.spec) } catch (e) {
      if (e instanceof SpecError) return { text: `Modelul generat nu se poate construi (${e.message}). Reformulați sau dați mai multe detalii.`, ai: true }
      throw e
    }
    const t = now()
    if (r.edit && cur) {
      const patch = { templateId: FREE_TEMPLATE_ID, spec, params: specDefaults(spec), material: r.material }
      await repos.designs.update(cur.id, withVersion(cur, patch, t))
      push(`modificarea designului „${cur.name}”`, async () => {
        await repos.designs.update(cur.id, { templateId: cur.templateId, params: cur.params, material: cur.material, versions: cur.versions, ...(cur.spec ? { spec: cur.spec } : {}) })
      })
      const nd = (await repos.designs.get(cur.id))!
      return { text: `${r.summary || 'Gata.'} Acum: ${await designSummary(nd)}.`, navigate: `/design3d/${cur.id}`, changed: true, ai: true }
    }
    const d = await repos.designs.create(newFreeDesign(spec, r.name, r.material))
    push(`designul „${d.name}”`, () => repos.designs.remove(d.id))
    return {
      text: `${r.summary ? `${r.summary} ` : ''}„${d.name}” e gata: ${await designSummary(d)}, ${d.material}. Ajustați dimensiunile din slidere sau spuneți-mi ce modific.`,
      navigate: `/design3d/${d.id}`, changed: true, ai: true,
    }
  }

  async function priceOf(material: string): Promise<number | undefined> {
    return (await repos.settings.get()).filamentPrices?.[material]
  }

  async function designSummary(d: Design3D): Promise<string> {
    await prepareDesign(d)
    const tm = templateFor(d)!
    const e = estimate(tm, d.params, d.material as MaterialId, d.infill, await priceOf(d.material))
    return `${e.size.map((x) => Math.round(x)).join(' × ')} mm, ~${Math.round(e.grams)} g, ${e.cost.toFixed(2).replace('.', ',')} lei`
  }

  async function execute(cmd: Command): Promise<Reply> {
    try { return await run(cmd) } catch (e) {
      if (e instanceof SpecError) return { text: `Modelul nu se poate construi așa: ${e.message}` }
      throw e
    }
  }

  async function run(cmd: Command): Promise<Reply> {
    const a = await addressee()
    const t = now()

    switch (cmd.intent) {
      case 'task.add': {
        let projectId: string | undefined
        let note = ''
        if (cmd.project) {
          const m = bestMatch(cmd.project, await repos.projects.list(), (p) => p.name)
          if (m.item) projectId = m.item.id
          else note = ` (nu am găsit proiectul „${cmd.project}”)`
        }
        const task = await repos.tasks.create({
          title: cmd.title, notes: '', priority: cmd.priority ?? 2, dueAt: cmd.dueAt, hasTime: cmd.hasTime,
          projectId, subtasks: [], done: false,
        })
        push(`taskul „${task.title}”`, () => repos.tasks.remove(task.id))
        return { text: pick(R.taskAdded(task.title, when(cmd.dueAt, cmd.hasTime, t), a), rng) + note, changed: true }
      }

      case 'project.addTask': {
        const m = bestMatch(cmd.project, await repos.projects.list(), (p) => p.name)
        if (!m.item) {
          const names = (await repos.projects.list()).map((p) => p.name).join(', ')
          return { text: `Nu găsesc proiectul „${cmd.project}”, ${a}. Am: ${names}.` }
        }
        if (!cmd.title) return { text: `Ce să adaug la ${m.item.name}, ${a}?` }
        const task = await repos.tasks.create({
          title: cmd.title, notes: '', priority: 2, dueAt: cmd.dueAt, hasTime: cmd.hasTime, projectId: m.item.id, subtasks: [], done: false,
        })
        push(`taskul „${task.title}”`, () => repos.tasks.remove(task.id))
        return { text: `${pick(R.taskAdded(task.title, when(cmd.dueAt, cmd.hasTime, t), a), rng)} Proiect: ${m.item.name}.`, changed: true }
      }

      case 'task.complete': {
        const m = await findTask(cmd.query)
        if (m.ambiguous) return { text: `Care dintre ele, ${a}? ${m.ambiguous.map((x) => `„${x.title}”`).join(', ')}.` }
        if (!m.item) {
          // „am făcut sport” → poate e un obicei
          const h = bestMatch(cmd.query, (await repos.habits.list()).filter((x) => !x.archived), (x) => x.name)
          if (h.item) return checkHabit(h.item.id, a, t)
          return { text: pick(R.notFound(cmd.query, a), rng) }
        }
        const res = await repos.tasks.complete(m.item.id)
        push(`bifarea „${m.item.title}”`, async () => {
          await repos.tasks.uncomplete(m.item!.id)
          if (res.next) await repos.tasks.remove(res.next.id)
        })
        const next = res.next?.dueAt !== undefined ? ` Următoarea dată: ${formatDue(res.next.dueAt, res.next.hasTime, t)}.` : ''
        return { text: pick(R.taskDone(m.item.title, a), rng) + next, changed: true }
      }

      case 'task.delete': {
        const m = await findTask(cmd.query, true)
        if (m.ambiguous) return { text: `Pe care îl șterg, ${a}? ${m.ambiguous.map((x) => `„${x.title}”`).join(', ')}.` }
        if (!m.item) return { text: pick(R.notFound(cmd.query, a), rng) }
        await repos.tasks.remove(m.item.id)
        push(`ștergerea „${m.item.title}”`, () => repos.tasks.restore(m.item!.id))
        return { text: pick(R.taskDeleted(m.item.title), rng), changed: true }
      }

      case 'task.list': {
        const all = await repos.tasks.list()
        let list: Task[]
        let label: string
        if (cmd.range === 'toate') { list = sortTasks(filterTasks(all, 'toate', t)); label = 'în total' }
        else if (cmd.range === 'saptamana') {
          const end = endOfDay(t + 6 * 86400000)
          list = sortTasks(all.filter((x) => !x.done && x.dueAt !== undefined && x.dueAt <= end)); label = 'săptămâna asta'
        } else {
          const offset = cmd.range === 'maine' ? 1 : cmd.day ?? 0
          const day = t + offset * 86400000
          list = offset === 0
            ? sortTasks(filterTasks(all, 'azi', t))
            : sortTasks(all.filter((x) => !x.done && x.dueAt !== undefined && x.dueAt >= startOfDay(day) && x.dueAt <= endOfDay(day)))
          label = offset === 0 ? 'azi' : offset === 1 ? 'mâine' : formatDateRo(new Date(day)).split(',')[0]!
          if (offset > 1) label = `${label}`
        }
        if (!list.length) return { text: pick(R.emptyDay(label === 'în total' ? 'pe listă' : label, a), rng) }
        const n = list.length
        return { text: `${n === 1 ? 'Aveți un task' : `Aveți ${n} taskuri`} ${label}: ${listTitles(list, t)}.` }
      }

      case 'note.add': {
        let projectId: string | undefined
        if (cmd.project) projectId = bestMatch(cmd.project, await repos.projects.list(), (p) => p.name).item?.id
        const title = noteTitle(cmd.text)
        const note = await repos.notes.create({ title, body: cmd.text, tags: [], pinned: false, projectId })
        push(`notița „${title}”`, () => repos.notes.remove(note.id))
        return { text: pick(R.noteAdded(title), rng), changed: true }
      }

      case 'project.create': {
        const p = await repos.projects.create({ name: cmd.name, color: '#00e5ff', status: 'activ', description: '' })
        push(`proiectul „${p.name}”`, () => repos.projects.remove(p.id))
        return { text: `Proiectul „${p.name}” e creat, ${a}. Să-i dăm de lucru.`, navigate: `/proiecte/${p.id}`, changed: true }
      }

      case 'project.status': {
        const m = bestMatch(cmd.project, await repos.projects.list(), (p) => p.name)
        if (!m.item) return { text: `Nu găsesc proiectul „${cmd.project}”, ${a}.` }
        const tasks = await repos.tasks.list()
        const open = sortTasks(tasks.filter((x) => x.projectId === m.item!.id && !x.done))
        const pr = projectProgress(tasks, m.item.id)
        if (!open.length) return { text: `La ${m.item.name} nu mai aveți nimic de făcut. Progres ${pr.percent}%.`, navigate: `/proiecte/${m.item.id}` }
        return { text: `La ${m.item.name} mai aveți ${open.length}: ${listTitles(open, t)}. Progres ${pr.percent}%.`, navigate: `/proiecte/${m.item.id}` }
      }

      case 'nav.open':
        return { text: pick(['Imediat.', 'Deschid.', 'Desigur.', `Pe ecran, ${a}.`], rng), navigate: PATHS[cmd.module] }

      case 'undo': {
        const e = undoStack.pop()
        if (!e) return { text: pick(R.nothingToUndo(a), rng) }
        await e.run()
        return { text: pick(R.undo(e.label), rng), changed: true }
      }

      case 'weather': {
        try {
          const f = await weather()
          // indexul zilei în prognoză (prognoza poate fi din cache de ieri)
          const target = new Date(t + cmd.day * 86400000)
          const key = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`
          const idx = f.daily.findIndex((d) => d.date === key)
          return { text: weatherReply(f, idx >= 0 ? idx : cmd.day, cmd.topic, a) }
        } catch {
          return { text: `Nu pot lua prognoza acum, ${a}. Verificați conexiunea la internet.` }
        }
      }
      case 'habit.check': {
        const habits = (await repos.habits.list()).filter((x) => !x.archived)
        if (!habits.length) return { text: `Nu aveți niciun obicei definit, ${a}. Le puteți crea în pagina Obiceiuri.`, navigate: '/obiceiuri' }
        const m = bestMatch(cmd.query, habits, (x) => x.name)
        if (m.ambiguous) return { text: `Care obicei, ${a}? ${m.ambiguous.map((x) => `„${x.name}”`).join(', ')}.` }
        if (!m.item) return { text: `Nu găsesc obiceiul „${cmd.query}”. Am: ${habits.map((x) => x.name).join(', ')}.` }
        return checkHabit(m.item.id, a, t)
      }
      case 'focus.start': {
        let taskId: string | undefined
        let label = 'Focus'
        if (cmd.task) {
          const m = await findTask(cmd.task)
          if (m.ambiguous) return { text: `Pe care task, ${a}? ${m.ambiguous.map((x) => `„${x.title}”`).join(', ')}.` }
          if (m.item) { taskId = m.item.id; label = m.item.title } else label = cmd.task[0]!.toUpperCase() + cmd.task.slice(1)
        }
        const prev = await repos.focus.active()
        const s = await repos.focus.start({ plannedMin: cmd.minutes, taskId, label })
        push(`sesiunea de focus`, () => repos.focus.remove(s.id))
        const on = label !== 'Focus' ? ` pe „${label}”` : ''
        return { text: pick(R.focusStart(cmd.minutes, on, a), rng) + (prev ? ' (am închis sesiunea anterioară)' : ''), navigate: '/focus', changed: true }
      }
      case 'focus.stop': {
        const cur = await repos.focus.active()
        if (!cur) return { text: `Nu rulează nicio sesiune de focus, ${a}.` }
        const done = await repos.focus.finish(cur.id, remainingMs(cur, t) === 0)
        const today = minutesOn(await repos.focus.list(), dateKey(t))
        return { text: `Sesiune oprită după ${formatMinutes(done.durationMin)}. Azi: ${formatMinutes(today)} de focus.`, changed: true }
      }
      case 'briefing': {
        const f = await weather().catch(() => undefined)
        const b = await buildBriefing(repos, t, f)
        await repos.settings.update({ lastBriefingDate: dateKey(t) })
        return { text: b.speech }
      }
      case 'design.new': {
        const m = matchTemplate(cmd.query)
        if (!m.template) {
          return {
            text: `Nu am încă un șablon pentru „${cmd.query}”, ${a}. Cele mai apropiate:`,
            suggestions: m.suggestions.map((x) => `design 3D ${x.name.toLowerCase()}`),
          }
        }
        return createDesign(m.template)
      }

      case 'design.modify':
      case 'design.material':
      case 'design.info':
      case 'design.export': {
        const d = await currentDesign()
        if (!d) return { text: `Nu aveți niciun design, ${a}. Spuneți de exemplu „vreau un design 3D pentru o cutie”.`, suggestions: ['design 3D cutie', 'design 3D suport telefon'] }
        await prepareDesign(d)
        const tm = templateFor(d)
        if (!tm) return { text: `Șablonul designului „${d.name}” nu mai există.` }
        const go = `/design3d/${d.id}`
        const mat = d.material as MaterialId

        if (cmd.intent === 'design.export') {
          const data = toSTL(meshOf(tm.build(d.params)), d.name)
          return { text: `Am exportat „${d.name}” ca STL. Deschideți-l în slicer (${await designSummary(d)}).`, download: { filename: `${slug(d.name)}.stl`, mime: 'model/stl', data } }
        }

        if (cmd.intent === 'design.info') {
          const e = estimate(tm, d.params, mat, d.infill, await priceOf(mat))
          const m = MATERIALS[mat]
          const size = `${e.size.map((x) => Math.round(x)).join(' × ')} mm`
          const text = {
            masa: `„${d.name}” cântărește cam ${Math.round(e.grams)} g în ${mat}, cu umplutură ${d.infill}%.`,
            cost: `Printul costă aproximativ ${e.cost.toFixed(2).replace('.', ',')} lei (${Math.round(e.grams)} g de ${mat}).`,
            timp: `Cam ${formatDuration(e.minutes)} de print, ${a}. Estimare — slicerul vă dă cifra exactă.`,
            dimensiuni: `„${d.name}”: ${size}.`,
            filament: `Aproximativ ${String(e.meters).replace('.', ',')} m de filament de 1,75 mm.`,
            material: `${mat}: duză ${m.nozzle[0]}–${m.nozzle[1]} °C, pat ${m.bed[0]}–${m.bed[1]} °C. Bun pentru ${m.goodFor}.`,
            general: `„${d.name}”: ${size}, ${mat}, ~${Math.round(e.grams)} g, ${String(e.meters).replace('.', ',')} m, ${e.cost.toFixed(2).replace('.', ',')} lei, ${formatDuration(e.minutes)} de print.`,
          }[cmd.topic]
          return { text, navigate: go }
        }

        if (cmd.intent === 'design.material') {
          if (cmd.material === d.material) return { text: `„${d.name}” e deja din ${d.material}, ${a}.` }
          const m = MATERIALS[cmd.material as MaterialId]
          await repos.designs.update(d.id, withVersion(d, { material: m.id }, t))
          push(`materialul (${d.material})`, async () => { await repos.designs.update(d.id, { material: d.material, versions: d.versions }) })
          const nd = (await repos.designs.get(d.id))!
          return { text: `Gata, ${m.id}. Duză ${m.nozzle[0]}–${m.nozzle[1]} °C, pat ${m.bed[0]}–${m.bed[1]} °C. Acum: ${await designSummary(nd)}.`, navigate: go, changed: true }
        }

        // modificări
        if (cmd.unsupported) return { text: `Încă nu știu să fac ${cmd.unsupported}, ${a}. Șabloanele mele au doar forme drepte. Vine într-o versiune viitoare.` }
        const res = applyChanges(tm, d.params, d.infill, cmd.changes)
        if (!res.lines.length) {
          const names = tm.params.map((p) => p.label.toLowerCase()).join(', ')
          return { text: `${tm.name} nu are ${res.unknown.map((u) => `„${u}”`).join(', ') || 'asta'}. Pot schimba: ${names}.` }
        }
        await repos.designs.update(d.id, withVersion(d, { params: res.params, infill: res.infill }, t))
        push(`modificarea designului „${d.name}”`, async () => { await repos.designs.update(d.id, { params: d.params, infill: d.infill, versions: d.versions }) })
        const nd = (await repos.designs.get(d.id))!
        const miss = res.unknown.length ? ` (${tm.name} nu are ${res.unknown.map((u) => `„${u}”`).join(', ')})` : ''
        return { text: `${res.lines.map(describeLine).join('; ')}.${miss} Acum: ${await designSummary(nd)}.`, navigate: go, changed: true }
      }

      case 'backup': {
        const b = await repos.backup.exportAll()
        await repos.settings.update({ lastBackupAt: t })
        const sum = backupSummary(b)
        const json = JSON.stringify(b)
        return {
          text: `Backup gata: ${pl(sum.tasks, 'task', 'taskuri')}, ${pl(sum.notes, 'notiță', 'notițe')}, ${pl(sum.projects, 'proiect', 'proiecte')}, ${pl(sum.habits, 'obicei', 'obiceiuri')}, ${pl(sum.designs, 'design', 'designuri')}. Păstrați fișierul într-un loc sigur, ${a}.`,
          download: { filename: backupFilename(t), mime: 'application/json', data: new TextEncoder().encode(json).buffer as ArrayBuffer },
        }
      }

      case 'resume': {
        const r = resumeTarget(await repos.devices.list())
        if (!r) return { text: `Nu am încă nimic de reluat, ${a}. Deschideți o notiță, un proiect sau un design și vă țin minte locul.` }
        const where = r.device.id === getDeviceId() ? '' : ` pe ${r.device.name}, ${ago(r.device.lastSeenAt, t)}`
        return { text: `Ați rămas la ${contextPhrase(r.context)}${where}. Deschid.`, navigate: r.context.path }
      }

      case 'search': {
        const [tasks, notes, projects, habits, designs] = await Promise.all([
          repos.tasks.list(), repos.notes.list(), repos.projects.list(), repos.habits.list(), repos.designs.list(),
        ])
        const res = searchAll({ tasks, notes, projects, habits, designs }, cmd.query)
        const path = `/cautare?q=${encodeURIComponent(cmd.query)}`
        if (!res.length) return { text: `Nu am găsit nimic despre „${cmd.query}”, ${a}.`, navigate: path }
        const top = res.slice(0, 3).map((r) => `„${r.title}” (${KIND_LABEL[r.kind].toLowerCase()})`).join(', ')
        return { text: `${res.length === 1 ? 'Un rezultat' : `${res.length} rezultate`} pentru „${cmd.query}”: ${top}${res.length > 3 ? '…' : '.'}`, navigate: path }
      }

      case 'smalltalk': {
        const d = new Date(t)
        switch (cmd.kind) {
          case 'salut': return { text: pick(R.greeting(greetingFor(d), a), rng) }
          case 'multumesc': return { text: pick(R.thanks(a), rng) }
          case 'cine': return { text: pick(R.who(), rng) }
          case 'ce_faci': return { text: pick(R.howAreYou(), rng) }
          case 'gluma': return { text: pick(R.jokes(), rng) }
          case 'ora': return { text: `Este ora ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}, ${a}.` }
          case 'data': return { text: `Astăzi e ${formatDateRo(d)}.` }
        }
        break
      }

      case 'help':
        return { text: `Iată câteva lucruri pe care le pot face, ${a}:`, suggestions: [...EXAMPLES].slice(0, 6) }

      case 'unknown':
        return { text: pick(R.unknown(a), rng), suggestions: cmd.suggestions }
    }
    return { text: pick(R.unknown(a), rng) }
  }

  /** Text → parse (cu proiectele cunoscute) → execute. Ce nu înțelege parserul merge la AI (dacă e activ). */
  async function handle(text: string): Promise<Reply> {
    const projects = (await repos.projects.list()).map((p) => p.name)
    const cmd = parse(text, { now: now(), projects })
    const ai = opts.ai?.()
    const needsAi = cmd.intent === 'unknown' || (cmd.intent === 'design.new' && !matchTemplate(cmd.query).template)
      || (cmd.intent === 'design.modify' && !!cmd.unsupported)
    if (!ai || !(ai.all || needsAi)) return execute(cmd)
    // offline: parserul local răspunde imediat; motivul apare doar dacă nici el n-a înțeles
    const offline = opts.online ? !opts.online() : typeof navigator !== 'undefined' && navigator.onLine === false
    if (offline) {
      const base = await execute(cmd)
      return needsAi ? { ...base, text: `${base.text} (Mod AI: fără internet.)` } : base
    }

    const a = await addressee()
    // designul curent (dacă a fost folosit recent) — ca AI-ul să-l poată modifica
    const cur = await currentDesign()
    const recent = cur && now() - Math.max(cur.openedAt ?? 0, cur.createdAt) < 6 * 3600_000 ? cur : undefined
    const design = recent && {
      name: recent.name, material: recent.material, params: recent.params,
      ...(freeSpec(recent) ? { spec: freeSpec(recent) } : { template: templateById(recent.templateId)?.name ?? recent.templateId }),
    }
    let r
    try {
      r = await ai.ask(text, { now: now(), projects, addressAs: a, localGuess: cmd.intent === 'unknown' ? undefined : JSON.stringify(cmd), ...(design ? { design } : {}) })
    } catch (e) {
      // AI indisponibil (cheie, limită, timp) → răspunsul parserului local (+ motivul dacă nici el n-a înțeles)
      const base = await execute(cmd)
      return needsAi ? { ...base, text: `${base.text} (Mod AI: ${(e as Error).message})` } : base
    }
    if (r.kind === 'answer') return { text: r.answer, ai: true }
    if (r.kind === 'design') {
      const t = templateById(r.templateId)
      if (t) return { ...(await createDesign(t, r)), ai: true }
      return execute(cmd)
    }
    if (r.kind === 'free') {
      try { return await applyFree(r, r.edit ? recent : undefined) } catch (e) {
        const base = await execute(cmd)
        return { ...base, text: `${base.text} (Motorul 3D nu s-a putut încărca: ${(e as Error).message})` }
      }
    }
    // comanda rescrisă trece O SINGURĂ DATĂ prin parser (fără buclă spre AI)
    const again = parse(r.command, { now: now(), projects })
    if (again.intent === 'unknown') return execute(cmd)
    return { ...(await execute(again)), ai: true }
  }

  return { execute, handle, canUndo: () => undoStack.length > 0 }
}

export type Executor = ReturnType<typeof createExecutor>
