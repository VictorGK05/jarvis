/** Un semnal scurt (WebAudio), fără fișiere audio. Nu face nimic dacă browserul nu poate. */
export function chime(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    ;[880, 1320, 1760].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = f
      o.type = 'sine'
      const at = ctx.currentTime + i * 0.18
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(0.25, at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
      o.connect(g).connect(ctx.destination)
      o.start(at)
      o.stop(at + 0.55)
    })
    setTimeout(() => void ctx.close(), 1500)
  } catch { /* fără sunet */ }
}
