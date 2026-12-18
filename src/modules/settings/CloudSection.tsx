import { useCloud } from '../../data'
import { pl } from '../../lib/format'
import { btnCls, btnGhostCls } from '../../ui/Modal'

/** Cont Google + sincronizare între dispozitive (Firebase). */
export function CloudSection() {
  const c = useCloud()
  const busy = c.status === 'loading' || c.status === 'signingIn' || c.status === 'migrating'
  const m = c.migration
  const moved = m ? m.added + m.updated : 0

  return (
    <div className="hud-panel mt-3 space-y-3 p-4">
      <h2 className="hud-title text-sm">Cont și sincronizare</h2>

      {c.status === 'off' && (
        <p className="text-sm text-muted">Sincronizarea în cloud nu e configurată încă. Datele stau doar pe acest dispozitiv.</p>
      )}

      {c.status !== 'off' && !c.user && (
        <>
          <p className="text-sm text-muted">
            Conectați-vă cu Google ca taskurile, notițele și proiectele să fie aceleași pe telefon și pe PC.
            La prima conectare, datele de pe acest dispozitiv se urcă în cont (fără dubluri).
          </p>
          <button onClick={() => void c.signIn()} disabled={busy} className={`${btnCls} w-full disabled:opacity-50`}>
            {c.status === 'signingIn' ? 'Se deschide Google…' : c.status === 'loading' ? 'Se încarcă…' : 'Conectează-te cu Google'}
          </button>
        </>
      )}

      {c.user && (
        <>
          <div className="flex items-center gap-3">
            {c.user.photo
              ? <img src={c.user.photo} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full border border-line" />
              : <span className="grid h-10 w-10 place-items-center rounded-full border border-line text-cyan">{c.user.name[0]}</span>}
            <div className="min-w-0">
              <p className="truncate text-sm">{c.user.name}</p>
              <p className="truncate text-xs text-muted">{c.user.email}</p>
            </div>
          </div>
          <p className="text-sm">
            {c.status === 'migrating'
              ? <span className="text-gold">Se urcă datele de pe acest dispozitiv…</span>
              : <span className="text-cyan">● Sincronizare activă</span>}
            <span className="block text-xs text-muted">Modificările apar pe celelalte dispozitive în câteva secunde; offline se trimit la reconectare.</span>
          </p>
          {m && (
            <p className="text-xs text-muted">
              Prima conectare: {moved ? `${pl(moved, 'element urcat', 'elemente urcate')}` : 'nimic nou de urcat'}
              {m.mergedProjects > 0 && `, ${pl(m.mergedProjects, 'proiect unit', 'proiecte unite')} cu cele existente`}.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => void c.resync()} disabled={busy} className={`${btnGhostCls} disabled:opacity-50`}>Reurcă datele locale</button>
            <button onClick={() => void c.signOut()} disabled={busy} className={`${btnGhostCls} disabled:opacity-50`}>Deconectează-te</button>
          </div>
          <p className="text-xs text-muted">După deconectare, aplicația revine la datele locale ale acestui dispozitiv.</p>
        </>
      )}

      {c.error && <p role="alert" className="text-sm text-alert">{c.error}</p>}
    </div>
  )
}
