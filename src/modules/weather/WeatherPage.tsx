import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { advice, dayLabel, describe, getForecast, ROMAN, type Forecast } from '../../services/weather'

const r = (n: number) => Math.round(n)
const hhmm = (iso?: string) => iso?.slice(11, 16) ?? ''

export default function WeatherPage() {
  const [f, setF] = useState<Forecast>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    try { setF(await getForecast({ force })); setError(false) } catch { setError(true) }
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const today = f?.daily[0]
  const nowIso = f?.current.time.slice(0, 13) ?? ''
  const hours = f?.hourly?.filter((h) => h.time.slice(0, 13) >= nowIso).slice(0, 12) ?? []
  const lo = f ? Math.min(...f.daily.map((d) => d.tMin)) : 0
  const hi = f ? Math.max(...f.daily.map((d) => d.tMax)) : 1

  return (
    <section className="mx-auto max-w-3xl p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="hud-title glow text-xl">Vreme · {ROMAN.name}</h1>
        <button onClick={() => void load(true)} disabled={loading}
          className="rounded-lg border border-cyan/50 bg-cyan/10 px-3 py-2 text-sm text-cyan disabled:opacity-50">
          {loading ? 'Se încarcă…' : 'Actualizează'}
        </button>
      </div>

      {error && !f && <p className="hud-panel mt-4 p-4 text-sm text-alert">Nu pot lua prognoza. Verificați conexiunea la internet.</p>}

      {f && today && (
        <>
          <motion.div className="hud-panel mt-4 p-5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-4">
              <span className="text-5xl" aria-hidden>{describe(f.current.code).icon}</span>
              <div>
                <p className="font-hud text-5xl font-semibold text-cyan glow">{r(f.current.temp)}°</p>
                <p className="text-sm text-muted">{describe(f.current.code).text} · resimțit {r(f.current.feels)}°</p>
              </div>
              <div className="ml-auto text-right text-xs text-muted">
                <p>max {r(today.tMax)}° · min {r(today.tMin)}°</p>
                <p>vânt {r(f.current.wind)} km/h</p>
                <p>umiditate {r(f.current.humidity)}%</p>
                {today.sunrise && <p>☀ {hhmm(today.sunrise)} – {hhmm(today.sunset)}</p>}
              </div>
            </div>
            <ul className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
              {advice(today).map((a) => <li key={a} className="text-gold">› {a}</li>)}
            </ul>
          </motion.div>

          {hours.length > 0 && (
            <div className="hud-panel mt-3 flex gap-3 overflow-x-auto p-3">
              {hours.map((h) => (
                <div key={h.time} className="flex min-w-12 flex-col items-center text-xs">
                  <span className="text-muted">{hhmm(h.time)}</span>
                  <span className="my-1 text-lg" aria-hidden>{describe(h.code).icon}</span>
                  <span>{r(h.temp)}°</span>
                  {h.precipProb >= 20 && <span className="text-cyan-dim">{h.precipProb}%</span>}
                </div>
              ))}
            </div>
          )}

          <ul className="mt-3 space-y-2">
            {f.daily.map((d, i) => {
              const left = ((d.tMin - lo) / (hi - lo || 1)) * 100
              const width = ((d.tMax - d.tMin) / (hi - lo || 1)) * 100
              return (
                <motion.li key={d.date} className="hud-panel flex items-center gap-3 px-4 py-3"
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                  <span className="w-20 font-hud text-sm font-semibold capitalize">{dayLabel(i, d.date)}</span>
                  <span className="text-xl" title={describe(d.code).text} aria-label={describe(d.code).text}>{describe(d.code).icon}</span>
                  <span className="w-10 text-right text-xs text-cyan-dim">{d.precipProb >= 20 ? `${d.precipProb}%` : ''}</span>
                  <span className="w-8 text-right text-sm text-muted">{r(d.tMin)}°</span>
                  <div className="relative h-1.5 flex-1 rounded-full bg-line/60">
                    <div className="absolute h-full rounded-full bg-gradient-to-r from-cyan to-gold" style={{ left: `${left}%`, width: `${Math.max(width, 4)}%` }} />
                  </div>
                  <span className="w-8 text-sm">{r(d.tMax)}°</span>
                </motion.li>
              )
            })}
          </ul>
          <p className="mt-3 text-center text-[11px] text-muted">
            Open-Meteo · actualizat {new Date(f.fetchedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
            {error && ' · offline, date salvate'}
          </p>
        </>
      )}
    </section>
  )
}
