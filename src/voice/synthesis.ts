/**
 * Vocea lui Jarvis (speechSynthesis). Alege o voce românească dacă există;
 * altfel folosește vocea implicită cu lang „ro-RO”.
 */
export function hasSynthesis(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

interface VoiceLike { lang: string; name: string; localService?: boolean; default?: boolean }

/** Preferă ro-RO, apoi orice „ro”, preferând vocile locale (merg offline). */
export function pickVoice<V extends VoiceLike>(voices: V[]): V | undefined {
  const ro = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('ro'))
  if (!ro.length) return undefined
  return ro.find((v) => v.lang.toLowerCase().replace('_', '-') === 'ro-ro' && v.localService)
    ?? ro.find((v) => v.lang.toLowerCase().replace('_', '-') === 'ro-ro')
    ?? ro[0]
}

/** Text curat pentru citit: fără ghilimele, săgeți, emoji, puncte de suspensie multiple. */
export function speakable(text: string): string {
  return text
    .replace(/[„”"«»*_`#]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/(?:ora |la ora |la )?(\d{1,2}):(\d{2})/g, (_, h: string, m: string) => (m === '00' ? `ora ${Number(h)}` : `ora ${Number(h)} și ${Number(m)}`))
    .replace(/\s+—\s+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}

let cachedVoices: SpeechSynthesisVoice[] = []

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!hasSynthesis()) return Promise.resolve([])
  const now = speechSynthesis.getVoices()
  if (now.length) { cachedVoices = now; return Promise.resolve(now) }
  // pe Chrome vocile vin asincron
  return new Promise((resolve) => {
    const done = () => { cachedVoices = speechSynthesis.getVoices(); resolve(cachedVoices) }
    speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1200)
  })
}

/** Citește textul; promisiunea se rezolvă când a terminat (sau a fost oprit). */
export async function speak(text: string, opts: { rate?: number; onStart?: () => void } = {}): Promise<void> {
  if (!hasSynthesis()) return
  const voices = cachedVoices.length ? cachedVoices : await loadVoices()
  speechSynthesis.cancel()
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(speakable(text))
    u.lang = 'ro-RO'
    const v = pickVoice(voices)
    if (v) u.voice = v
    u.rate = opts.rate ?? 1
    u.pitch = 0.95
    u.onstart = () => opts.onStart?.()
    u.onend = () => resolve()
    u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

export function stopSpeaking(): void {
  if (hasSynthesis()) speechSynthesis.cancel()
}
