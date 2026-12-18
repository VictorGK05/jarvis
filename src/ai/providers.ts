import { RESULT_SCHEMA, systemPrompt, userPrompt } from './prompt'
import { AiError, type AiConfig, type AiContext } from './types'

/** Un furnizor primește textul și întoarce JSON-ul brut (validat apoi de parseAiResult). */
export type AiProvider = (text: string, ctx: AiContext, signal: AbortSignal) => Promise<string>

const CLAUDE_MODELS = { 'claude-haiku': 'claude-haiku-5-5', 'claude-sonnet': 'claude-sonnet-5-5' } as const

/** Gemini (Google AI Studio) — nivel gratuit. */
export function geminiProvider(key: string, model: string, fetchFn: typeof fetch = fetch): AiProvider {
  return async (text, ctx, signal) => {
    let res: Response
    try {
      res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt() }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt(text, ctx) }] }],
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: RESULT_SCHEMA, maxOutputTokens: 16384 },
        }),
      })
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new AiError('AI-ul nu a răspuns la timp.', 'timeout')
      throw new AiError('Fără internet — AI-ul nu e disponibil acum.', 'network')
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      const body = await res.text().catch(() => '')
      if (/API_KEY|api key|PERMISSION/i.test(body) || res.status !== 400) throw new AiError('Cheia Gemini nu e validă.', 'auth')
      if (/model/i.test(body)) throw new AiError(`Modelul Gemini „${model}” nu există. Verificați numele în Setări.`, 'bad')
      throw new AiError('Gemini a refuzat cererea.', 'bad')
    }
    if (res.status === 404) throw new AiError(`Modelul Gemini „${model}” nu există. Verificați numele în Setări.`, 'bad')
    if (res.status === 429) throw new AiError('Limita gratuită Gemini a fost atinsă — încercați mai târziu.', 'quota')
    if (!res.ok) throw new AiError(`Gemini: eroare ${res.status}.`, 'network')
    const j = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] }
    const c = j.candidates?.[0]
    if (c?.finishReason === 'SAFETY' || c?.finishReason === 'PROHIBITED_CONTENT') throw new AiError('AI-ul a refuzat să răspundă.', 'refusal')
    const out = c?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
    if (!out) throw new AiError('Gemini nu a dat niciun răspuns.', 'bad')
    return out
  }
}

/** Claude (Anthropic) — cheia utilizatorului, apel direct din browser. SDK-ul se încarcă doar la prima folosire. */
export function claudeProvider(key: string, which: keyof typeof CLAUDE_MODELS, fetchFn?: typeof fetch): AiProvider {
  return async (text, ctx, signal) => {
    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    // cheia e a utilizatorului și stă doar în browserul lui — singurul caz în care apelul din browser e potrivit
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000, ...(fetchFn ? { fetch: fetchFn } : {}) })
    try {
      const res = await client.messages.create({
        model: CLAUDE_MODELS[which],
        max_tokens: 8000,
        system: [{ type: 'text', text: systemPrompt(), cache_control: { type: 'ephemeral' } }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: RESULT_SCHEMA as unknown as Record<string, unknown> } },
        messages: [{ role: 'user', content: userPrompt(text, ctx) }],
      }, { signal })
      if (res.stop_reason === 'refusal') throw new AiError('AI-ul a refuzat să răspundă.', 'refusal')
      const out = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
      if (!out) throw new AiError('Claude nu a dat niciun răspuns.', 'bad')
      return out
    } catch (e) {
      if (e instanceof AiError) throw e
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError('Cheia Anthropic nu e validă.', 'auth')
      if (e instanceof Anthropic.RateLimitError) throw new AiError('Limita Anthropic a fost atinsă — încercați mai târziu.', 'quota')
      if (e instanceof Anthropic.BadRequestError && /credit|billing/i.test(e.message)) throw new AiError('Contul Anthropic nu are credit.', 'quota')
      if (e instanceof Anthropic.APIUserAbortError || e instanceof Anthropic.APIConnectionTimeoutError) throw new AiError('AI-ul nu a răspuns la timp.', 'timeout')
      if (e instanceof Anthropic.APIConnectionError) throw new AiError('Fără internet — AI-ul nu e disponibil acum.', 'network')
      if (e instanceof Anthropic.APIError) throw new AiError(`Claude: eroare ${e.status ?? ''}.`, 'network')
      throw e
    }
  }
}

export function providerFor(c: AiConfig): AiProvider {
  if (c.provider === 'gemini') return geminiProvider(c.geminiKey.trim(), c.geminiModel.trim() || 'gemini-flash-latest')
  return claudeProvider(c.anthropicKey.trim(), c.provider)
}
