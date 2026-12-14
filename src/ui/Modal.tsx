import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Icon } from './Icon'

/** Fereastră modală: foaie de jos pe mobil, centrată pe PC. Folosește cu <AnimatePresence>. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-bg/75 backdrop-blur-sm md:items-center"
      onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="hud-panel max-h-[90vh] w-full overflow-y-auto rounded-b-none p-4 md:max-w-lg md:rounded-xl"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="hud-title text-sm">{title}</h2>
          <button onClick={onClose} aria-label="Închide" className="text-muted"><Icon name="close" /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  )
}

export const inputCls = 'w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-base text-text placeholder:text-muted focus:border-cyan/60 focus:outline-none focus-visible:outline-none'
export const btnCls = 'rounded-lg border border-cyan/50 bg-cyan/10 px-4 py-2 text-sm font-semibold text-cyan active:bg-cyan/20'
export const btnGhostCls = 'rounded-lg border border-line px-4 py-2 text-sm text-muted active:bg-line/40'
