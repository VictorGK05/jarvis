import { describe, expect, it } from 'vitest'
import { parseAiResult } from '../parse'
import { claudeProvider, geminiProvider } from '../providers'
import { askAi, askerFor, AiError, DEFAULT_AI } from '..'
import { systemPrompt, userPrompt } from '../prompt'

const ctx = { now: new Date(2026, 11, 18, 10, 30).getTime(), projects: ['Kuma'], addressAs: 'domnule' }
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })
const sig = () => new AbortController().signal

describe('AI — validarea răspunsului', () => {
  it('comandă / răspuns', () => {
    expect(parseAiResult('{"kind":"command","command":"adaugă task sun la bancă mâine","answer":""}')).toEqual({ kind: 'command', command: 'adaugă task sun la bancă mâine' })
    expect(parseAiResult('```json\n{"kind":"answer","answer":"Bună ziua."}\n```')).toEqual({ kind: 'answer', answer: 'Bună ziua.' })
  })
  it('model liber: material validat, spec păstrat pentru validarea din executor', () => {
    const r = parseAiResult(JSON.stringify({ kind: 'free', free: { name: 'Matriță', material: 'XYZ', edit: true, summary: 'ok', spec: { parts: [] } } }))
    expect(r).toMatchObject({ kind: 'free', name: 'Matriță', material: 'PLA', edit: true, summary: 'ok', spec: { parts: [] } })
    expect(() => parseAiResult('{"kind":"free","free":{"name":"x"}}')).toThrow(AiError)
  })
  it('design: parametri necunoscuți ignorați, valori limitate la șablon, material validat', () => {
    const r = parseAiResult(JSON.stringify({ kind: 'design', design: { templateId: 'cutie', name: 'Cutie șuruburi', material: 'XYZ', params: [{ key: 'L', value: 9999 }, { key: 'zzz', value: 1 }, { key: 'H', value: 30 }] } }))
    expect(r).toMatchObject({ kind: 'design', templateId: 'cutie', name: 'Cutie șuruburi', material: 'PLA' })
    if (r.kind !== 'design') throw 0
    expect(r.params.L).toBe(300)
    expect(r.params.H).toBe(30)
    expect(r.params).not.toHaveProperty('zzz')
  })
  it('respinge JSON invalid, gol sau cu șablon inexistent', () => {
    expect(() => parseAiResult('nu e json')).toThrow(AiError)
    expect(() => parseAiResult('{"kind":"command","command":""}')).toThrow(AiError)
    expect(() => parseAiResult('{"kind":"design","design":{"templateId":"racheta"}}')).toThrow(AiError)
  })
})

describe('AI — prompt', () => {
  it('instrucțiunile fixe conțin șabloanele și exemplele; data e doar în partea variabilă', () => {
    const s = systemPrompt()
    expect(s).toContain('suport')
    expect(s).toContain('adaugă task cumpără filament mâine la 5')
    expect(s).not.toMatch(/2026/)
    expect(userPrompt('salut', ctx)).toMatch(/18 decembrie 2026/)
    expect(userPrompt('salut', ctx)).toContain('Kuma')
    expect(userPrompt('fă găuri', { ...ctx, design: { name: 'Cutie', material: 'PLA', params: { L: 50 } } })).toContain('Designul curent')
    expect(systemPrompt()).toContain('kind="free"')
  })
})

describe('AI — Gemini', () => {
  it('trimite cheia în antet, schema JSON și citește textul', async () => {
    let req: { url: string; init: RequestInit } | undefined
    const p = geminiProvider('cheie', 'gemini-flash-latest', (async (url: string, init: RequestInit) => {
      req = { url, init }
      return json({ candidates: [{ content: { parts: [{ text: '{"kind":"answer","answer":"Da."}' }] } }] })
    }) as typeof fetch)
    expect(await p('salut', ctx, sig())).toContain('Da.')
    expect(req!.url).toContain('models/gemini-flash-latest:generateContent')
    expect(req!.url).not.toContain('cheie')
    expect((req!.init.headers as Record<string, string>)['x-goog-api-key']).toBe('cheie')
    const body = JSON.parse(req!.init.body as string)
    expect(body.generationConfig.responseMimeType).toBe('application/json')
    expect(body.generationConfig.responseJsonSchema.required).toContain('kind')
  })
  it('erori traduse: cheie greșită, limită, fără internet', async () => {
    const f = (r: () => Promise<Response>) => geminiProvider('k', 'm', r as unknown as typeof fetch)
    await expect(f(async () => json({ error: { message: 'API key not valid' } }, 400))('x', ctx, sig())).rejects.toMatchObject({ code: 'auth' })
    await expect(f(async () => json({}, 429))('x', ctx, sig())).rejects.toMatchObject({ code: 'quota' })
    await expect(f(async () => { throw new TypeError('Failed to fetch') })('x', ctx, sig())).rejects.toMatchObject({ code: 'network' })
  })
})

describe('AI — Claude', () => {
  it('model Haiku 5.5, structured output, efort mic; citește textul', async () => {
    let body: Record<string, unknown> = {}
    const p = claudeProvider('sk-test', 'claude-haiku', (async (_u: string, init: RequestInit) => {
      body = JSON.parse(init.body as string)
      return json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"kind":"command","command":"ce am azi"}' }], usage: { input_tokens: 1, output_tokens: 1 } })
    }) as typeof fetch)
    expect(await p('ce am de făcut astăzi', ctx, sig())).toContain('ce am azi')
    expect(body.model).toBe('claude-haiku-5-5')
    expect(body).not.toHaveProperty('thinking')
    expect(body.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } })
  })
  it('refuz și cheie greșită → AiError', async () => {
    const refuse = claudeProvider('k', 'claude-sonnet', (async () => json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', stop_reason: 'refusal', content: [], usage: { input_tokens: 1, output_tokens: 0 } })) as unknown as typeof fetch)
    await expect(refuse('x', ctx, sig())).rejects.toMatchObject({ code: 'refusal' })
    const bad = claudeProvider('k', 'claude-haiku', (async () => json({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 401)) as unknown as typeof fetch)
    await expect(bad('x', ctx, sig())).rejects.toMatchObject({ code: 'auth' })
  })
})

describe('AI — askAi / askerFor', () => {
  it('fără cheie sau oprit → undefined', () => {
    expect(askerFor(DEFAULT_AI)).toBeUndefined()
    expect(askerFor({ ...DEFAULT_AI, on: true })).toBeUndefined()
    expect(askerFor({ ...DEFAULT_AI, on: true, geminiKey: 'k' })).toMatchObject({ all: true })
    expect(askerFor({ ...DEFAULT_AI, on: true, geminiKey: 'k', mode: 'fallback' })?.all).toBe(false)
  })
  it('limită de timp', async () => {
    const slow = (_t: string, _c: unknown, s: AbortSignal) => new Promise<string>((_r, rej) => s.addEventListener('abort', () => rej(new DOMException('x', 'AbortError'))))
    await expect(askAi('x', ctx, slow, 20)).rejects.toMatchObject({ code: 'timeout' })
  })
})
