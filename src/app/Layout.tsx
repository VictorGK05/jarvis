import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { modules } from '../modules/registry'
import { Icon } from '../ui/Icon'
import { JarvisProvider } from './jarvisState'
import { BrainProvider, useBrain } from './brainContext'
import { FocusProvider, useFocus } from './focusContext'
import { formatClock } from '../data/logic/focus'
import { useDeviceTracker } from './deviceTracker'

const primary = modules.filter((m) => m.nav === 'primary')
const more = modules.filter((m) => m.nav === 'more')

export default function Layout({ children }: { children: ReactNode }) {
  return (
    // animațiile respectă „reduce motion” din sistem
    <MotionConfig reducedMotion="user">
      <JarvisProvider>
        <BrainProvider>
          <FocusProvider>
            <Shell>{children}</Shell>
          </FocusProvider>
        </BrainProvider>
      </JarvisProvider>
    </MotionConfig>
  )
}

function Shell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  useDeviceTracker()
  // titlul tabului după modulul curent
  const { pathname } = useLocation()
  useEffect(() => {
    const m = modules.find((x) => x.path === pathname) ?? modules.find((x) => x.path.includes(':') && pathname.startsWith(x.path.split(':')[0]!))
    document.title = m && m.id !== 'home' ? `${m.title} · J.A.R.V.I.S.` : 'J.A.R.V.I.S.'
  }, [pathname])
  // Ctrl+K / Cmd+K sau „/” (când nu scrieți într-un câmp) → căutare
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      const typing = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); navigate('/cautare') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])
  return (
    <div className="flex min-h-full">
      {/* PC: sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-panel/60 p-4 md:flex">
        <div className="hud-logo glow mb-8 px-2 text-lg">J.A.R.V.I.S.</div>
        <nav className="flex flex-col gap-1">
          {modules.filter((m) => m.nav !== 'hidden').map((m) => (
            <NavLink key={m.id} to={m.path} end={m.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-cyan/10 text-cyan glow' : 'text-muted hover:text-text'}`}>
              <Icon name={m.icon} className="h-5 w-5" />{m.title}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs text-muted">Sisteme online · v{__APP_VERSION__}</p>
      </aside>

      <main className="min-w-0 flex-1 pb-28 md:pb-8" style={{ paddingTop: 'env(safe-area-inset-top)' }}>{children}</main>

      {/* Mobil: bară jos + buton mare de microfon */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/90 backdrop-blur md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Navigare principală">
        <div className="relative mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-2 pb-2">
          <NavItem to={primary[0]!.path} icon={primary[0]!.icon} label={primary[0]!.title} />
          <NavItem to={primary[1]!.path} icon={primary[1]!.icon} label={primary[1]!.title} />
          <MicButton />
          <NavItem to={primary[2]!.path} icon={primary[2]!.icon} label={primary[2]!.title} />
          <button onClick={() => setMenuOpen(true)} className="flex flex-col items-center gap-1 text-[11px] text-muted">
            <Icon name="more" /> Mai mult
          </button>
        </div>
      </nav>

      <FocusPill />

      <AnimatePresence>
        {menuOpen && <MoreMenu onClose={() => setMenuOpen(false)} />}
      </AnimatePresence>
    </div>
  )
}

/** Cronometrul de focus vizibil pe celelalte pagini. */
function FocusPill() {
  const { active, remaining } = useFocus()
  const { pathname } = useLocation()
  if (!active || pathname === '/focus') return null
  return (
    <Link to="/focus" aria-label="Sesiune de focus în desfășurare"
      className="fixed right-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-2 rounded-full border border-gold/60 bg-bg/90 px-3 py-1.5 font-hud text-sm text-gold backdrop-blur md:top-4 md:right-6 md:bottom-auto"
      style={{ boxShadow: '0 0 12px rgba(255,182,39,0.35)' }}>
      <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />
      <span className="tabular-nums">{formatClock(remaining)}</span>
      <span className="max-w-28 truncate text-xs text-muted">{active.label}</span>
    </Link>
  )
}

function NavItem({ to, icon, label }: { to: string; icon: Parameters<typeof Icon>[0]['name']; label: string }) {
  return (
    <NavLink to={to} end className={({ isActive }) =>
      `flex flex-col items-center gap-1 text-[11px] ${isActive ? 'text-cyan glow' : 'text-muted'}`}>
      <Icon name={icon} />{label}
    </NavLink>
  )
}

/** Butonul central: ascultă. Dacă browserul nu are recunoaștere vocală, devine buton de tastatură. */
function MicButton() {
  const { canListen, listening, toggleListening } = useBrain()
  const navigate = useNavigate()

  const onClick = () => {
    navigate('/')
    if (canListen) toggleListening()
    else setTimeout(() => document.getElementById('command-input')?.focus(), 50)
  }

  return (
    <div className="flex justify-center">
      <button onClick={onClick} aria-pressed={canListen ? listening : undefined}
        aria-label={canListen ? (listening ? 'Oprește ascultarea' : 'Vorbește cu Jarvis') : 'Scrie o comandă'}
        className={`-mt-8 flex h-16 w-16 items-center justify-center rounded-full border-2 border-cyan text-cyan transition-all glow-box ${listening ? 'scale-110 bg-cyan/20 shadow-[0_0_30px_rgba(0,229,255,0.8)]' : 'bg-bg'}`}>
        <Icon name={canListen ? 'mic' : 'keyboard'} className="h-7 w-7" />
      </button>
    </div>
  )
}

function MoreMenu({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-40 bg-bg/70 backdrop-blur-sm md:hidden" onClick={onClose}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="hud-panel absolute inset-x-3 bottom-3 p-4" onClick={(e) => e.stopPropagation()}
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
        <div className="mb-3 flex items-center justify-between">
          <span className="hud-title text-sm">Module</span>
          <button onClick={onClose} aria-label="Închide" className="text-muted"><Icon name="close" /></button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {more.map((m) => (
            <NavLink key={m.id} to={m.path} onClick={onClose}
              className="flex flex-col items-center gap-2 rounded-lg border border-line p-3 text-xs text-text active:bg-cyan/10">
              <Icon name={m.icon} className="h-6 w-6 text-cyan" />{m.title}
            </NavLink>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}
