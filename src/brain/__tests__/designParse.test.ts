import { describe, expect, it } from 'vitest'
import { parse } from '../parser'

const P = (s: string) => parse(s, { now: new Date(2026, 11, 14, 10).getTime(), projects: ['Kuma'] })

describe('comenzi design 3D', () => {
  it.each<[string, object]>([
    ['mai înalt cu 2 cm', { intent: 'design.modify', changes: [{ kind: 'delta', dim: 'inaltime', value: 20 }] }],
    ['fă-l mai lat cu 10 mm', { intent: 'design.modify', changes: [{ kind: 'delta', dim: 'latime', value: 10 }] }],
    ['mai scurt cu 1,5 cm', { intent: 'design.modify', changes: [{ kind: 'delta', dim: 'lungime', value: -15 }] }],
    ['mai subțire', { intent: 'design.modify', changes: [{ kind: 'delta', dim: 'grosime', value: -1 }] }],
    ['mai înaltă cu 20%', { intent: 'design.modify', changes: [{ kind: 'pct', dim: 'inaltime', value: 20 }] }],
    ['lățimea 80 mm', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'latimea', value: 80 }] }],
    ['înălțimea de 5 cm', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'inaltimea', value: 50 }] }],
    ['pereți de 3 mm', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'pereti', value: 3 }] }],
    ['unghiul 70 de grade', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'unghiul', value: 70 }] }],
    ['4 compartimente', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'compartimente', value: 4 }] }],
    ['pune cinci compartimente', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'compartimente', value: 5 }] }],
    ['lungime 100 și lățime 60', { intent: 'design.modify', changes: [{ kind: 'set', dim: 'lungime', value: 100 }, { kind: 'set', dim: 'latime', value: 60 }] }],
    ['adaugă capac', { intent: 'design.modify', changes: [{ kind: 'toggle', dim: 'capac', on: true }] }],
    ['fără capac', { intent: 'design.modify', changes: [{ kind: 'toggle', dim: 'capac', on: false }] }],
    ['scoate capacul', { intent: 'design.modify', changes: [{ kind: 'toggle', dim: 'capac', on: false }] }],
    ['pune-l pe dublu', { intent: 'design.modify', changes: [{ kind: 'scale', factor: 2 }] }],
    ['fă-l mai mare cu 10%', { intent: 'design.modify', changes: [{ kind: 'scale', factor: 1.1 }] }],
    ['umplutura 30%', { intent: 'design.modify', changes: [{ kind: 'infill', value: 30 }] }],
    ['rotunjește colțurile', { intent: 'design.modify', changes: [], unsupported: 'colțuri rotunjite' }],
    ['fă-l din PETG', { intent: 'design.material', material: 'PETG' }],
    ['schimbă materialul pe asa', { intent: 'design.material', material: 'ASA' }],
    ['cât cântărește', { intent: 'design.info', topic: 'masa' }],
    ['cât costă printul', { intent: 'design.info', topic: 'cost' }],
    ['cât durează printarea', { intent: 'design.info', topic: 'timp' }],
    ['ce dimensiuni are', { intent: 'design.info', topic: 'dimensiuni' }],
    ['exportă STL', { intent: 'design.export' }],
    ['descarcă fișierul stl', { intent: 'design.export' }],
  ])('%s', (s, cmd) => expect(P(s)).toEqual(cmd))

  it('nu fură alte comenzi', () => {
    expect(P('adaugă task cumpără filament PETG mâine').intent).toBe('task.add')
    expect(P('câte grade sunt afară').intent).toBe('weather')
    expect(P('ce am azi').intent).toBe('task.list')
    expect(P('adaugă task cumpără capac').intent).toBe('task.add')
  })
})

describe('căutare (parser)', () => {
  it.each([
    ['caută filament', 'filament'],
    ['găsește notița despre roblox', 'notița despre roblox'],
    ['unde am scris despre rază', 'rază'],
    ['caută după kuma', 'kuma'],
  ])('%s', (s, q) => expect(P(s)).toEqual({ intent: 'search', query: q }))
})
