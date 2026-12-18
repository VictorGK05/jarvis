/**
 * Recunoașterea vocală (Web Speech API), în română.
 * Există doar în unele browsere (Chrome, Edge, Android). Unde lipsește, UI-ul ascunde microfonul.
 */

// Tipuri minime (API-ul nu e în lib.dom pentru toate browserele)
interface RecResult { isFinal: boolean; 0: { transcript: string } }
interface RecEvent { resultIndex: number; results: ArrayLike<RecResult> }
interface RecErrorEvent { error: string }
interface Rec {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((e: RecEvent) => void) | null
  onerror: ((e: RecErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecCtor = new () => Rec

function ctor(): RecCtor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export function hasRecognition(): boolean {
  return !!ctor()
}

export type ListenError = 'permisiune' | 'fara-sunet' | 'retea' | 'altceva'

const ERRORS: Record<string, ListenError> = {
  'not-allowed': 'permisiune', 'service-not-allowed': 'permisiune', 'no-speech': 'fara-sunet',
  'audio-capture': 'fara-sunet', network: 'retea',
}

export interface Listener { stop: () => void }

/** Pornește ascultarea unei singure fraze. */
export function listen(handlers: {
  onInterim?: (text: string) => void
  onFinal: (text: string) => void
  onError?: (e: ListenError) => void
  onEnd?: () => void
}): Listener | undefined {
  const C = ctor()
  if (!C) return undefined
  const rec = new C()
  rec.lang = 'ro-RO'
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1
  let finalText = ''
  rec.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]!
      if (r.isFinal) finalText += r[0].transcript
      else interim += r[0].transcript
    }
    if (interim) handlers.onInterim?.(finalText + interim)
  }
  rec.onerror = (e) => { if (e.error !== 'aborted') handlers.onError?.(ERRORS[e.error] ?? 'altceva') }
  rec.onend = () => {
    if (finalText.trim()) handlers.onFinal(finalText.trim())
    handlers.onEnd?.()
  }
  try {
    rec.start()
  } catch {
    handlers.onError?.('altceva')
    return undefined
  }
  return { stop: () => rec.stop() }
}
