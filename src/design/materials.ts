/** Materiale de printare 3D (valori tipice; verificați eticheta filamentului). */
export type MaterialId = 'PLA' | 'PETG' | 'ABS' | 'ASA' | 'TPU'

export interface Material {
  id: MaterialId
  /** g/cm³ */
  density: number
  nozzle: [number, number]
  bed: [number, number]
  /** 1–5 */
  strength: number
  flexibility: number
  heat: number
  /** preț implicit, lei/kg */
  pricePerKg: number
  goodFor: string
  avoid: string
  color: string
}

export const MATERIALS: Record<MaterialId, Material> = {
  PLA: {
    id: 'PLA', density: 1.24, nozzle: [190, 220], bed: [50, 60], strength: 3, flexibility: 1, heat: 1, pricePerKg: 100,
    goodFor: 'prototipuri, decor, organizatoare, piese de interior', avoid: 'soare direct, mașina vara, piese care se încălzesc (> 55 °C)', color: '#00e5ff',
  },
  PETG: {
    id: 'PETG', density: 1.27, nozzle: [230, 250], bed: [70, 85], strength: 4, flexibility: 2, heat: 3, pricePerKg: 110,
    goodFor: 'piese funcționale, suporturi, recipiente, exterior ușor', avoid: 'detalii foarte fine (face fire), punți lungi', color: '#7cff6b',
  },
  ABS: {
    id: 'ABS', density: 1.04, nozzle: [230, 260], bed: [95, 110], strength: 4, flexibility: 2, heat: 4, pricePerKg: 100,
    goodFor: 'piese rezistente la căldură, carcase', avoid: 'imprimante fără incintă (se deformează), camere neaerisite (miros)', color: '#ffb627',
  },
  ASA: {
    id: 'ASA', density: 1.07, nozzle: [240, 260], bed: [90, 110], strength: 4, flexibility: 2, heat: 4, pricePerKg: 130,
    goodFor: 'exterior: rezistă la UV și intemperii', avoid: 'imprimante fără incintă, încăperi neaerisite', color: '#ff6ec7',
  },
  TPU: {
    id: 'TPU', density: 1.21, nozzle: [210, 230], bed: [40, 60], strength: 3, flexibility: 5, heat: 2, pricePerKg: 160,
    goodFor: 'piese flexibile: huse, tampoane, garnituri, picioare antiderapante', avoid: 'piese rigide, viteze mari, extrudere Bowden lungi', color: '#b388ff',
  },
}

export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[]
