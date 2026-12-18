import { clampParam, defaults, templateById } from '../design/templates'
import { MATERIAL_IDS } from '../design/materials'
import { AiError, type AiResult } from './types'

/** Validează strict răspunsul modelului (nu are încredere în el). */
export function parseAiResult(raw: string): AiResult {
  let j: Record<string, unknown>
  try {
    // unele modele înconjoară JSON-ul cu ```json … ```
    j = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch { throw new AiError('Răspuns AI ilizibil.', 'bad') }
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  if (j.kind === 'command' && str(j.command)) return { kind: 'command', command: str(j.command).slice(0, 300) }
  if (j.kind === 'answer' && str(j.answer)) return { kind: 'answer', answer: str(j.answer).slice(0, 1200) }
  if (j.kind === 'design' && j.design && typeof j.design === 'object') {
    const d = j.design as Record<string, unknown>
    const t = templateById(str(d.templateId))
    if (!t) throw new AiError('Șablon necunoscut în răspunsul AI.', 'bad')
    const params = defaults(t)
    for (const p of Array.isArray(d.params) ? d.params : []) {
      const { key, value } = (p ?? {}) as { key?: unknown; value?: unknown }
      const def = t.params.find((x) => x.key === key)
      if (def && typeof value === 'number' && Number.isFinite(value)) params[def.key] = clampParam(def, value)
    }
    const material = (MATERIAL_IDS as string[]).includes(str(d.material)) ? str(d.material) : t.material
    return { kind: 'design', templateId: t.id, name: str(d.name).slice(0, 60) || t.name, material, params }
  }
  if (j.kind === 'free' && j.free && typeof j.free === 'object') {
    const f = j.free as Record<string, unknown>
    if (!f.spec || typeof f.spec !== 'object') throw new AiError('Model 3D lipsă în răspunsul AI.', 'bad')
    const material = (MATERIAL_IDS as string[]).includes(str(f.material)) ? str(f.material) : 'PLA'
    return { kind: 'free', name: str(f.name).slice(0, 60) || 'Model', material, edit: f.edit === true, spec: f.spec, summary: str(f.summary).slice(0, 300) }
  }
  throw new AiError('Răspuns AI incomplet.', 'bad')
}
