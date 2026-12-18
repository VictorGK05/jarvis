import { describe, expect, it } from 'vitest'
import { meshOf, partTriangles, signedVolume } from '../geometry'
import { estimate, recommendations, recommendedInfill } from '../estimate'
import { matchTemplate } from '../match'
import { clampParam, defaults, templateById, TEMPLATES } from '../templates'
import { newDesign, previousVersion, withVersion } from '../designs'
import type { Design3D } from '../../data/models'

describe('șabloane 3D', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s: piese valide la valorile implicite, minime și maxime', (_, t) => {
    for (const pick of ['default', 'min', 'max'] as const) {
      const p = Object.fromEntries(t.params.map((d) => [d.key, pick === 'default' ? d.default : d[pick]]))
      // ex. gaura nu poate depăși diametrul: valorile extreme trebuie tratate de șablon
      const parts = t.build(p)
      expect(parts.length).toBeGreaterThan(0)
      for (const part of parts) expect(signedVolume(partTriangles(part))).toBeGreaterThan(0)
    }
    expect(meshOf(t.build(defaults(t))).length).toBeGreaterThan(0)
  })

  it('cutie 80×60×40, perete 2: volum exact și dimensiuni', () => {
    const t = templateById('cutie')!
    const e = estimate(t, defaults(t), 'PLA', 15)
    expect(e.size).toEqual([80, 60, 40])
    // plin: 80·60·40 − 76·56·38 = 30 272 mm³
    expect(e.volumeCm3).toBeCloseTo(30.3, 1)
    expect(e.grams).toBeGreaterThan(25)
    expect(e.grams).toBeLessThan(40)
    expect(e.cost).toBeCloseTo((e.grams / 1000) * 100, 1)
    expect(e.meters).toBeGreaterThan(8)
    expect(e.minutes).toBeGreaterThan(30)
  })

  it('capacul dublează aproape cutia pe lungime; compartimentele cresc volumul', () => {
    const box = templateById('cutie')!
    const withLid = estimate(box, { ...defaults(box), capac: 1 }, 'PLA', 15)
    expect(withLid.size[0]).toBe(170)
    const org = templateById('organizator')!
    const v3 = estimate(org, defaults(org), 'PLA', 15).volumeCm3
    const v5 = estimate(org, { ...defaults(org), n: 5 }, 'PLA', 15).volumeCm3
    expect(v5).toBeGreaterThan(v3)
  })

  it('PETG e mai greu decât ABS la același volum; umplutura mai mare = mai greu', () => {
    const t = templateById('coltar')!
    const p = defaults(t)
    expect(estimate(t, p, 'PETG', 40).grams).toBeGreaterThan(estimate(t, p, 'ABS', 40).grams)
    expect(estimate(t, p, 'PETG', 80).grams).toBeGreaterThanOrEqual(estimate(t, p, 'PETG', 20).grams)
  })

  it('recomandări', () => {
    const t = templateById('suport-telefon')!
    expect(recommendedInfill(t)).toBe(25)
    const r = recommendations(t, defaults(t), 'PLA', 25)
    expect(r[0]).toBe('Umplutură 25% (recomandat).')
    expect(r).toContain('Fără suporturi.')
    expect(r.join(' ')).toMatch(/PETG\/ASA/)
    expect(recommendations(t, { ...defaults(t), a: 45 }, 'PETG', 25)).toContain('Are nevoie de suporturi.')
  })

  it('limite parametri', () => {
    const d = templateById('cutie')!.params.find((x) => x.key === 't')!
    expect(clampParam(d, 0.1)).toBe(0.8)
    expect(clampParam(d, 2.33)).toBe(2.4)
    expect(clampParam(d, 99)).toBe(6)
  })

  it.each([
    ['un suport de telefon pentru birou', 'suport-telefon'],
    ['o cutie cu capac', 'cutie'],
    ['organizator pentru sertar', 'organizator'],
    ['un carlig de perete', 'carlig'],
    ['un coltar in L', 'coltar'],
    ['distantier de 5 mm', 'saiba'],
    ['ghiveci pentru cactus', 'ghiveci'],
    ['carcasa pentru arduino', 'carcasa'],
    ['o placuta cu numele', 'placa'],
    ['suport pentru bobina de filament', 'bobina'],
    ['un ghiveceu', 'ghiveci'],
    ['o cutiuța', 'cutie'],
  ])('„%s” → %s', (q, id) => {
    expect(matchTemplate(q).template?.id).toBe(id)
  })

  it('obiect necunoscut → sugestii', () => {
    const r = matchTemplate('o navă spațială')
    expect(r.template).toBeUndefined()
    expect(r.suggestions).toHaveLength(3)
  })

  it('versiuni: salvare și revenire', () => {
    const t = templateById('cutie')!
    const d = { ...newDesign(t), id: 'x', createdAt: 0, updatedAt: 0 } as Design3D
    expect(d).toMatchObject({ name: 'Cutie', material: 'PLA', infill: 15, params: { L: 80 } })
    const patch = withVersion(d, { params: { ...d.params, H: 60 } }, 1)
    const d2 = { ...d, ...patch } as Design3D
    expect(d2.versions).toHaveLength(1)
    expect(previousVersion(d2)).toMatchObject({ params: { H: 40 }, versions: [] })
    expect(previousVersion(d)).toBeUndefined()
  })
})

describe('valori extreme', () => {
  it('organizator mic cu multe compartimente și ghiveci mic cu gaură mare rămân valide', () => {
    const org = templateById('organizator')!
    for (const part of org.build({ L: 40, W: 30, H: 10, t: 5, n: 12 })) expect(signedVolume(partTriangles(part))).toBeGreaterThan(0)
    const g = templateById('ghiveci')!
    for (const part of g.build({ D: 30, H: 20, t: 1.2, hole: 30 })) expect(signedVolume(partTriangles(part))).toBeGreaterThan(0)
  })
})
