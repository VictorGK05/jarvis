import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** Regula de arhitectură: UI-ul nu atinge stocarea direct, doar prin interfețele din src/data. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (f === '__tests__') return []  // testele pot folosi adaptorul local direct
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p] : []
  })
}

describe('arhitectură', () => {
  it('modulele și UI-ul nu importă Dexie / Firebase / adaptoare direct', () => {
    const offenders = ['src/modules', 'src/app', 'src/ui', 'src/brain']
      .flatMap((d) => { try { return files(d) } catch { return [] } })
      .filter((f) => /from ['"](dexie|firebase[^'"]*|[^'"]*data\/(local|firebase)[^'"]*)['"]/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})
