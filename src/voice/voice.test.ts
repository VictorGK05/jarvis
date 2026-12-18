import { describe, expect, it } from 'vitest'
import { pickVoice, speakable } from './synthesis'

describe('voce', () => {
  it('alege vocea română locală', () => {
    const v = pickVoice([
      { lang: 'en-US', name: 'Eng' },
      { lang: 'ro-RO', name: 'Ioana online', localService: false },
      { lang: 'ro_RO', name: 'Ioana local', localService: true },
    ])
    expect(v?.name).toBe('Ioana local')
  })
  it('fără voce română → nimic', () => expect(pickVoice([{ lang: 'en-GB', name: 'x' }])).toBeUndefined())
  it('text curat pentru citit', () => {
    expect(speakable('Am adăugat „Cumpără filament” pentru mâine 17:00.')).toBe('Am adăugat Cumpără filament pentru mâine ora 17.')
    expect(speakable('la 17:30')).toBe('ora 17 și 30')
  })
})
