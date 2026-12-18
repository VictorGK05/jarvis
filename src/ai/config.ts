import { DEFAULT_AI, type AiConfig } from './types'

const KEY = 'jarvis.ai'

/** Configurația AI e locală (per dispozitiv), separată de setările sincronizate. */
export function loadAiConfig(): AiConfig {
  try { return { ...DEFAULT_AI, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { ...DEFAULT_AI } }
}

export function saveAiConfig(patch: Partial<AiConfig>): AiConfig {
  const next = { ...loadAiConfig(), ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* mod privat */ }
  window.dispatchEvent(new Event('jarvis-ai'))
  return next
}

export const aiReady = (c: AiConfig) => c.on && !!(c.provider === 'gemini' ? c.geminiKey : c.anthropicKey).trim()
