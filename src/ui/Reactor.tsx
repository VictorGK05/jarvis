import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

export type ReactorState = 'idle' | 'listening' | 'speaking'

/**
 * „Reactorul” Jarvis: inele concentrice care se rotesc.
 * - idle: puls lent
 * - listening: puls rapid + inele mai luminoase
 * - speaking: bare de undă în jurul miezului
 * Fiecare inel e un strat separat (div rotit), ca rotația să fie mereu în jurul centrului.
 */
export function Reactor({ state = 'idle', size = 220 }: { state?: ReactorState; size?: number }) {
  const reduce = useReducedMotion()
  const active = state !== 'idle'

  const Ring = ({ duration, dir = 1, children }: { duration: number; dir?: number; children: ReactNode }) => (
    <motion.div className="absolute inset-0"
      animate={reduce ? undefined : { rotate: 360 * dir }}
      transition={{ duration: active ? duration / 2 : duration, repeat: Infinity, ease: 'linear' }}>
      <svg viewBox="0 0 200 200" className="h-full w-full overflow-visible">{children}</svg>
    </motion.div>
  )

  const bars = Array.from({ length: 32 }, (_, i) => i)

  return (
    <div className="relative" style={{ width: size, height: size }} role="img"
      aria-label={state === 'listening' ? 'Jarvis ascultă' : state === 'speaking' ? 'Jarvis vorbește' : 'Jarvis în așteptare'}>
      <div className="absolute inset-0 rounded-full transition-shadow duration-500"
        style={{ boxShadow: `0 0 ${active ? 90 : 50}px rgba(0,229,255,${active ? 0.35 : 0.16})` }} />

      {/* undă de voce când vorbește */}
      {state === 'speaking' && (
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full overflow-visible">
          {bars.map((i) => {
            const a = (i / bars.length) * Math.PI * 2
            return (
              <motion.line key={i}
                x1={100 + Math.cos(a) * 80} y1={100 + Math.sin(a) * 80}
                x2={100 + Math.cos(a) * 90} y2={100 + Math.sin(a) * 90}
                stroke="#00e5ff" strokeWidth={2.5} strokeLinecap="round"
                animate={reduce ? undefined : { opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 0.5 + (i % 5) * 0.12, repeat: Infinity, delay: (i % 7) * 0.05 }} />
            )
          })}
        </svg>
      )}

      <Ring duration={40}>
        <circle cx="100" cy="100" r="94" fill="none" stroke="#00e5ff" strokeOpacity={active ? 0.7 : 0.3} strokeWidth="1" strokeDasharray="2 6" />
      </Ring>
      <Ring duration={18} dir={-1}>
        <circle cx="100" cy="100" r="72" fill="none" stroke="#00e5ff" strokeWidth="6" strokeDasharray="34 10" strokeOpacity="0.85" />
      </Ring>
      <Ring duration={10}>
        <circle cx="100" cy="100" r="56" fill="none" stroke="#0aa3b8" strokeWidth="2" strokeDasharray="80 20 10 20" />
      </Ring>

      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="reactor-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#eaffff" />
            <stop offset="45%" stopColor="#00e5ff" />
            <stop offset="100%" stopColor="#00e5ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="44" fill="none" stroke="#00e5ff" strokeOpacity="0.5" strokeWidth="1.5" />
      </svg>

      {/* miezul care pulsează */}
      <motion.div className="absolute inset-0"
        animate={reduce ? undefined : { scale: active ? [1, 1.15, 1] : [1, 1.05, 1], opacity: [0.85, 1, 0.85] }}
        transition={{ duration: state === 'listening' ? 0.8 : state === 'speaking' ? 0.5 : 3, repeat: Infinity, ease: 'easeInOut' }}>
        <svg viewBox="0 0 200 200" className="h-full w-full">
          <circle cx="100" cy="100" r="36" fill="url(#reactor-core)" />
        </svg>
      </motion.div>
    </div>
  )
}
