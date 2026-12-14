/** Recunoașterea vocală există doar în unele browsere (Chrome/Edge/Android). */
export function hasSpeechRecognition(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as unknown as Record<string, unknown>
  return 'SpeechRecognition' in w || 'webkitSpeechRecognition' in w
}
