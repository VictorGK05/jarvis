import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLive, useRepos } from '../data'
import type { FocusSession } from '../data/models'
import { remainingMs } from '../data/logic/focus'
import { pick, R } from '../brain/responses'
import { chime } from '../lib/beep'
import { hasSynthesis, speak } from '../voice/synthesis'

interface Focus {
  /** sesiunea în desfășurare */
  active?: FocusSession
  /** ms rămase (se actualizează la fiecare secundă) */
  remaining: number
  /** toate sesiunile (pt. statistici) */
  sessions: FocusSession[]
}

const Ctx = createContext<Focus | null>(null)

/**
 * Cronometrul global de focus: merge oriunde în aplicație (și după reîncărcare — sesiunea stă în baza de date).
 * La final: semnal sonor, voce, notificare.
 */
export function FocusProvider({ children }: { children: ReactNode }) {
  const repos = useRepos()
  const sessions = useLive<FocusSession[]>((r) => r.focus) ?? []
  const active = sessions.filter((s) => s.endedAt === undefined).sort((a, b) => b.startedAt - a.startedAt)[0]
  const [now, setNow] = useState(Date.now())
  const finishing = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])

  const remaining = active ? remainingMs(active, now) : 0

  useEffect(() => {
    if (!active || remaining > 0 || finishing.current === active.id) return
    finishing.current = active.id
    void (async () => {
      await repos.focus.finish(active.id, true)
      const s = await repos.settings.get()
      const a = s.addressAs === 'Vic' ? s.displayName : 'domnule'
      const text = pick(R.focusDone(active.plannedMin, a))
      if (s.soundsOn) chime()
      if (s.voiceOn && hasSynthesis()) void speak(text, { rate: s.voiceRate })
      try {
        if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible')
          new Notification('J.A.R.V.I.S. — focus încheiat', { body: text, icon: `${import.meta.env.BASE_URL}pwa-192.png` })
      } catch { /* notificări indisponibile */ }
    })()
  }, [active, remaining, repos])

  return <Ctx.Provider value={{ active, remaining, sessions }}>{children}</Ctx.Provider>
}

export function useFocus(): Focus {
  const v = useContext(Ctx)
  if (!v) throw new Error('useFocus trebuie folosit în FocusProvider')
  return v
}
