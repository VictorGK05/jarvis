import { describe, expect, it } from 'vitest'
import { parse } from '../parser'
import type { Command } from '../types'

// Luni, 14 decembrie 2026, ora 10:00
const NOW = new Date(2026, 11, 14, 10, 0).getTime()
const at = (d: number, h = 0, mi = 0) => new Date(2026, 11, d, h, mi).getTime()
const PROJECTS = ['Shrink Ray For Animals (Roblox)', 'Printuri 3D', 'Kuma']
const p = (s: string) => parse(s, { now: NOW, projects: PROJECTS })

/** Fraze reale → rezultat așteptat (se verifică doar câmpurile date). */
const CASES: [string, Partial<Command> & { intent: Command['intent'] }][] = [
  // adăugare task
  ['adaugă task cumpără filament mâine la 5', { intent: 'task.add', title: 'Cumpără filament', dueAt: at(15, 17), hasTime: true }],
  ['adauga task cumpara filament', { intent: 'task.add', title: 'Cumpara filament', dueAt: undefined }],
  ['adaugă sarcină să sun la bancă vineri', { intent: 'task.add', title: 'Sun la bancă', dueAt: at(18) }],
  ['pune pe listă să iau pâine', { intent: 'task.add', title: 'Iau pâine' }],
  ['Jarvis, amintește-mi poimâine dimineață să sun la mama', { intent: 'task.add', title: 'Sun la mama', dueAt: at(16, 9), hasTime: true }],
  ['adaga task urgent plătesc factura', { intent: 'task.add', title: 'Plătesc factura', priority: 1 }],
  ['adaugă task verific comenzile pentru Kuma', { intent: 'task.add', title: 'Verific comenzile', project: 'Kuma' }],
  ['trebuie să printez suportul pe 20 decembrie', { intent: 'task.add', title: 'Printez suportul', dueAt: at(20) }],
  ['adaugă un task nou peste 2 ore verific printul', { intent: 'task.add', title: 'Verific printul', dueAt: NOW + 7200_000 }],
  ['te rog adaugă task curăț imprimanta cu prioritate mică', { intent: 'task.add', title: 'Curăț imprimanta', priority: 3 }],
  ['nu uita să cumpăr PETG diseară', { intent: 'task.add', title: 'Cumpăr PETG', dueAt: at(14, 19) }],
  // bifare / ștergere
  ['bifează cumpără filament', { intent: 'task.complete', query: 'cumpără filament' }],
  ['bifeza taskul sun la banca', { intent: 'task.complete', query: 'sun la banca' }],
  ['am terminat cu factura', { intent: 'task.complete', query: 'factura' }],
  ['gata cu printul', { intent: 'task.complete', query: 'printul' }],
  ['șterge taskul cumpără filament', { intent: 'task.delete', query: 'cumpără filament' }],
  ['stege pâine de pe listă', { intent: 'task.delete', query: 'pâine' }],
  // listă
  ['ce am azi', { intent: 'task.list', range: 'azi' }],
  ['ce am de făcut mâine?', { intent: 'task.list', range: 'maine' }],
  ['ce mai am azi', { intent: 'task.list', range: 'azi' }],
  ['ce am săptămâna asta', { intent: 'task.list', range: 'saptamana' }],
  ['lista de taskuri', { intent: 'task.list', range: 'toate' }],
  // notițe
  ['notează idee pentru Roblox: animale care zboară', { intent: 'note.add', text: 'Idee pentru Roblox: animale care zboară' }],
  ['noteaza ca filamentul PETG costa 90 lei', { intent: 'note.add', text: 'Filamentul PETG costa 90 lei' }],
  ['ține minte că parola de la wifi e pe frigider', { intent: 'note.add', text: 'Parola de la wifi e pe frigider' }],
  ['notează culori noi pentru cutii la proiectul Kuma', { intent: 'note.add', text: 'Culori noi pentru cutii', project: 'Kuma' }],
  // proiecte
  ['adaugă la proiectul Kuma: comandă cutii', { intent: 'project.addTask', project: 'Kuma', title: 'Comandă cutii' }],
  ['adauga la proiectul shrink ray testez raza mâine', { intent: 'project.addTask', project: 'Shrink Ray For Animals (Roblox)', title: 'Testez raza', dueAt: at(15) }],
  ['ce mai am de făcut la Kuma', { intent: 'project.status', project: 'Kuma' }],
  ['cum stau cu proiectul printuri 3d', { intent: 'project.status', project: 'Printuri 3D' }],
  ['creează proiect nou Magazin online', { intent: 'project.create', name: 'Magazin online' }],
  // vreme
  ['cum e vremea', { intent: 'weather', day: 0, topic: 'general' }],
  ['va ploua mâine?', { intent: 'weather', day: 1, topic: 'ploaie' }],
  ['câte grade sunt afară', { intent: 'weather', day: 0, topic: 'temperatura' }],
  ['iau umbrela azi?', { intent: 'weather', day: 0, topic: 'ploaie' }],
  ['ninge vineri?', { intent: 'weather', day: 4, topic: 'zapada' }],
  // obiceiuri
  ['bifează obiceiul sport', { intent: 'habit.check', query: 'sport' }],
  ['am făcut obiceiul citit azi', { intent: 'habit.check', query: 'citit' }],
  // focus
  ['pornește focus 25 minute', { intent: 'focus.start', minutes: 25 }],
  ['porneste pomodoro de 50 de minute', { intent: 'focus.start', minutes: 50 }],
  ['începe focus pe taskul scriptul razei', { intent: 'focus.start', minutes: 25, task: 'scriptul razei' }],
  ['oprește focusul', { intent: 'focus.stop' }],
  // altele
  ['briefing', { intent: 'briefing' }],
  ['dă-mi briefingul', { intent: 'briefing' }],
  ['deschide notițele', { intent: 'nav.open', module: 'notes' }],
  ['arată-mi proiectele', { intent: 'nav.open', module: 'projects' }],
  ['anulează', { intent: 'undo' }],
  ['anuleaza ultima actiune', { intent: 'undo' }],
  ['vreau să fac un design 3D pentru un suport de telefon', { intent: 'design.new', query: 'suport de telefon' }],
  ['vreau să fac un proiect: un suport de telefon pentru birou', { intent: 'design.new', query: 'suport de telefon pentru birou' }],
  ['fă-mi o cutie 3d', { intent: 'design.new', query: 'cutie' }],
  ['design 3D cutie cu capac', { intent: 'design.new', query: 'cutie cu capac' }],
  ['vreau să printez un cârlig', { intent: 'design.new', query: 'carlig' }],
  ['vreau un model 3d pentru o navă spațială', { intent: 'design.new', query: 'nava spatiala' }],
  ['salut Jarvis', { intent: 'smalltalk', kind: 'salut' }],
  ['mersi', { intent: 'smalltalk', kind: 'multumesc' }],
  ['cine ești', { intent: 'smalltalk', kind: 'cine' }],
  ['spune-mi o glumă', { intent: 'smalltalk', kind: 'gluma' }],
  ['ce știi să faci', { intent: 'help' }],
  // fără potriviri false („bancă” ≠ „banc”; temperatura de printare ≠ vreme) → ajung la modul AI
  ['ar trebui să nu uit de telefonul la bancă', { intent: 'unknown' }],
  ['la ce temperatură usuc filamentul PLA?', { intent: 'unknown' }],
  ['ce temperatură e afară', { intent: 'weather' }],
]

describe('parser — fraze reale', () => {
  it.each(CASES)('%s', (text, expected) => {
    expect(p(text)).toMatchObject(expected)
  })
  it(`are cel puțin 40 de fraze (${CASES.length})`, () => expect(CASES.length).toBeGreaterThanOrEqual(40))
})

describe('parser — necunoscute', () => {
  it('sugerează 3 comenzi apropiate', () => {
    const r = p('vreau să văd vremea de afară poate')
    expect(r.intent).toBe('weather')
    const u = p('blabla xyz')
    expect(u.intent).toBe('unknown')
    if (u.intent === 'unknown') expect(u.suggestions).toHaveLength(3)
  })
  it('sugestiile sunt relevante', () => {
    const u = p('ce proiecte am la mine')
    if (u.intent === 'unknown') expect(u.suggestions.join(' ')).toMatch(/proiect/)
  })
})
