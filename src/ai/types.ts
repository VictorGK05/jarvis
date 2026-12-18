/** Mod AI (opțional): comenzile pe care parserul nu le înțelege merg la un model AI. */
export type AiProviderId = 'gemini' | 'claude-haiku' | 'claude-sonnet'

export interface AiConfig {
  on: boolean
  provider: AiProviderId
  /** cheile stau DOAR în acest browser (localStorage) — nu se sincronizează, nu ajung în repo */
  geminiKey: string
  anthropicKey: string
  /** modelul Gemini (alias implicit, actualizat de Google) */
  geminiModel: string
  /** 'all' = orice mesaj trece prin AI (offline → parserul local); 'fallback' = doar ce nu înțelege parserul */
  mode: 'all' | 'fallback'
}

export const DEFAULT_AI: AiConfig = { on: false, provider: 'gemini', geminiKey: '', anthropicKey: '', geminiModel: 'gemini-flash-latest', mode: 'all' }

export interface AiContext {
  /** data și ora curentă (ms) */
  now: number
  projects: string[]
  /** numele cu care e adresat Vic */
  addressAs: string
  /** ce a înțeles parserul local (indiciu pentru AI) */
  localGuess?: string
  /** designul deschis/ultimul folosit (pentru modificări prin chat) */
  design?: { name: string; material: string; template?: string; params: Record<string, number>; spec?: unknown }
}

/** Ce poate întoarce AI-ul. */
export type AiResult =
  /** o comandă reformulată pe care parserul o înțelege */
  | { kind: 'command'; command: string }
  /** un răspuns liber (întrebări generale) */
  | { kind: 'answer'; answer: string }
  /** un design 3D: șablon + parametri */
  | { kind: 'design'; templateId: string; name: string; material: string; params: Record<string, number> }
  /** un model 3D liber (spec brut — validat de executor cu validateSpec); edit = înlocuiește designul curent */
  | { kind: 'free'; name: string; material: string; edit: boolean; spec: unknown; summary: string }

export class AiError extends Error {
  constructor(message: string, readonly code: 'nokey' | 'auth' | 'quota' | 'network' | 'refusal' | 'bad' | 'timeout') { super(message) }
}

export const PROVIDERS: Record<AiProviderId, { label: string; hint: string; key: 'geminiKey' | 'anthropicKey' }> = {
  gemini: { label: 'Gemini (gratuit)', hint: 'Cheie gratuită din Google AI Studio (aistudio.google.com → Get API key).', key: 'geminiKey' },
  'claude-haiku': { label: 'Claude Haiku 5.5 (ieftin)', hint: 'Cheie din console.anthropic.com → API keys (plătit, câțiva lei pe lună).', key: 'anthropicKey' },
  'claude-sonnet': { label: 'Claude Sonnet 5.5 (pentru lucruri grele)', hint: 'Aceeași cheie Anthropic; mai scump decât Haiku.', key: 'anthropicKey' },
}
