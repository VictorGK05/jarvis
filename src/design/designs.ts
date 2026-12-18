import type { Design3D, NewEntity } from '../data/models'
import { recommendedInfill } from './estimate'
import { defaults, type Template } from './templates'

/** Un design nou din șablon, cu valorile implicite. */
export function newDesign(t: Template, name?: string, projectId?: string): NewEntity<Design3D> {
  const params = defaults(t)
  const infill = recommendedInfill(t)
  return { name: name || t.name, templateId: t.id, params, material: t.material, infill, projectId, versions: [] }
}

/** Patch care salvează starea curentă în istoric (max 30) înainte de o modificare. */
export function withVersion(d: Design3D, patch: Partial<Pick<Design3D, 'params' | 'material' | 'infill'>>, at: number) {
  const versions = [...d.versions, { at, params: d.params, material: d.material, infill: d.infill }].slice(-30)
  return { ...patch, versions }
}

/** Revine la versiunea anterioară (o scoate din istoric). */
export function previousVersion(d: Design3D) {
  const last = d.versions.at(-1)
  if (!last) return undefined
  return { params: last.params, material: last.material, infill: last.infill, versions: d.versions.slice(0, -1) }
}
