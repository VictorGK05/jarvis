import type { Design3D, NewEntity } from '../data/models'
import { recommendedInfill } from './estimate'
import { defaults, templateById, type Template } from './templates'
import { FREE_TEMPLATE_ID, specDefaults, specTemplate, type FreeSpec } from './free'
import { loadCsg } from './csg'

/** Un design nou din șablon, cu valorile implicite. */
export function newDesign(t: Template, name?: string, projectId?: string): NewEntity<Design3D> {
  const params = defaults(t)
  const infill = recommendedInfill(t)
  return { name: name || t.name, templateId: t.id, params, material: t.material, infill, projectId, versions: [] }
}

/** Modelul liber al designului (doar dacă designul chiar e liber — un spec vechi rămas după revenire e ignorat). */
export const freeSpec = (d: Pick<Design3D, 'templateId' | 'spec'> | undefined): FreeSpec | undefined =>
  d?.templateId === FREE_TEMPLATE_ID ? d.spec : undefined

/** Patch care salvează starea curentă în istoric (max 30) înainte de o modificare. */
export function withVersion(d: Design3D, patch: Partial<Pick<Design3D, 'params' | 'material' | 'infill' | 'templateId' | 'spec' | 'name'>>, at: number) {
  const spec = freeSpec(d)
  const v = { at, params: d.params, material: d.material, infill: d.infill, ...(patch.templateId || patch.spec ? { templateId: d.templateId, ...(spec ? { spec } : {}) } : {}) }
  return { ...patch, versions: [...d.versions, v].slice(-30) }
}

/** Revine la versiunea anterioară (o scoate din istoric). */
export function previousVersion(d: Design3D) {
  const last = d.versions.at(-1)
  if (!last) return undefined
  return {
    params: last.params, material: last.material, infill: last.infill, versions: d.versions.slice(0, -1),
    ...(last.templateId ? { templateId: last.templateId } : {}), ...(last.spec ? { spec: last.spec } : {}),
  }
}

/** Șablonul unui design: unul predefinit sau modelul liber (spec) văzut ca șablon. */
export function templateFor(d: Pick<Design3D, 'templateId' | 'spec' | 'name' | 'material'>): Template | undefined {
  const spec = freeSpec(d)
  return spec ? specTemplate(spec, d.name, d.material) : templateById(d.templateId)
}

/** Modelele libere au nevoie de motorul CSG încărcat înainte de templateFor(...).build. */
export async function prepareDesign(d: Pick<Design3D, 'templateId' | 'spec'>): Promise<void> {
  if (freeSpec(d)) await loadCsg()
}

/** Design nou dintr-un model liber. */
export function newFreeDesign(spec: FreeSpec, name: string, material: string, infill?: number, projectId?: string): NewEntity<Design3D> {
  const t = specTemplate(spec, name, material)
  return {
    name, templateId: FREE_TEMPLATE_ID, spec, params: specDefaults(spec), material: t.material,
    infill: infill ?? recommendedInfill(t), projectId, versions: [],
  }
}
