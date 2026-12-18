import { parseAiResult } from './parse'
import { providerFor, type AiProvider } from './providers'
import { aiReady } from './config'
import { AiError, type AiConfig, type AiContext, type AiResult } from './types'

export { loadAiConfig, saveAiConfig, aiReady } from './config'
export * from './types'

/** Întreabă AI-ul (cu limită de timp). Aruncă AiError cu mesaj în română. */
export async function askAi(text: string, ctx: AiContext, provider: AiProvider, timeoutMs = 60_000): Promise<AiResult> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    return parseAiResult(await provider(text, ctx, ctl.signal))
  } catch (e) {
    if (ctl.signal.aborted && !(e instanceof AiError)) throw new AiError('AI-ul nu a răspuns la timp.', 'timeout')
    throw e
  } finally { clearTimeout(t) }
}

/** Funcția pe care o primește executorul: undefined dacă modul AI e oprit / fără cheie. */
export type AskFn = (text: string, ctx: AiContext) => Promise<AiResult>
export interface Asker { ask: AskFn; all: boolean }
export function askerFor(c: AiConfig): Asker | undefined {
  if (!aiReady(c)) return undefined
  const p = providerFor(c)
  return { ask: (text, ctx) => askAi(text, ctx, p), all: c.mode !== 'fallback' }
}
