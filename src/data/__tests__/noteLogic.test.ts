import { describe, expect, it } from 'vitest'
import { allTags, parseTags, searchNotes, sortNotes } from '../logic/notes'
import type { Note } from '../models'

let i = 0
const mk = (over: Partial<Note>): Note => ({ id: `n${i++}`, createdAt: 0, updatedAt: 0, title: '', body: '', tags: [], pinned: false, ...over })

describe('notițe', () => {
  const notes = [
    mk({ title: 'Shrink Ray – idei', body: 'Raza micșorează animalele', tags: ['roblox'], updatedAt: 1 }),
    mk({ title: 'Cutii Kuma', body: 'Dimensiuni ambalaje', tags: ['kuma', 'idei'], updatedAt: 3 }),
    mk({ title: 'Fixată', pinned: true, updatedAt: 0 }),
  ]
  it('căutare fără diacritice, în titlu și conținut', () => {
    expect(searchNotes(notes, 'micsoreaza').map((n) => n.title)).toEqual(['Shrink Ray – idei'])
    expect(searchNotes(notes, 'KUMA dimensiuni')).toHaveLength(1)
    expect(searchNotes(notes, '')).toHaveLength(3)
  })
  it('caută și în etichete', () => expect(searchNotes(notes, 'roblox')).toHaveLength(1))
  it('sortare: fixate, apoi recente', () => expect(sortNotes(notes).map((n) => n.title)).toEqual(['Fixată', 'Cutii Kuma', 'Shrink Ray – idei']))
  it('etichete cu numărători', () => expect(allTags(notes)[0]).toEqual({ tag: 'idei', count: 1 }))
  it('parseTags', () => expect(parseTags('Idei, roblox ,#Kuma idei')).toEqual(['idei', 'roblox', 'kuma']))
})
