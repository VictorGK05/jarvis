/**
 * Vreme — Open-Meteo (gratuit, fără cheie). Roman, Neamț.
 * Funcții pure pt. descriere/sfaturi/răspuns + fetch cu cache local (30 min).
 */
export const ROMAN = { lat: 46.92, lon: 26.93, name: 'Roman' }

export interface DayForecast {
  date: string // YYYY-MM-DD
  code: number
  tMax: number
  tMin: number
  precipProb: number // %
  precipSum: number // mm
  snowSum: number // cm
  windMax: number // km/h
  sunrise?: string
  sunset?: string
}

export interface Forecast {
  fetchedAt: number
  current: { temp: number; feels: number; code: number; wind: number; humidity: number; isDay: boolean; time: string }
  daily: DayForecast[]
  /** probabilitatea de precipitații pe orele rămase din ziua curentă */
  hourly?: { time: string; temp: number; precipProb: number; code: number }[]
}

export const WEATHER_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${ROMAN.lat}&longitude=${ROMAN.lon}` +
  '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,is_day' +
  '&hourly=temperature_2m,precipitation_probability,weather_code' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,sunrise,sunset' +
  '&timezone=Europe%2FBucharest&forecast_days=7'

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseOpenMeteo(j: any, fetchedAt: number): Forecast {
  const d = j.daily
  const daily: DayForecast[] = (d.time as string[]).map((date, i) => ({
    date,
    code: d.weather_code[i],
    tMax: d.temperature_2m_max[i],
    tMin: d.temperature_2m_min[i],
    precipProb: d.precipitation_probability_max?.[i] ?? 0,
    precipSum: d.precipitation_sum?.[i] ?? 0,
    snowSum: d.snowfall_sum?.[i] ?? 0,
    windMax: d.wind_speed_10m_max?.[i] ?? 0,
    sunrise: d.sunrise?.[i],
    sunset: d.sunset?.[i],
  }))
  const c = j.current
  const h = j.hourly
  return {
    fetchedAt,
    current: {
      temp: c.temperature_2m, feels: c.apparent_temperature, code: c.weather_code,
      wind: c.wind_speed_10m, humidity: c.relative_humidity_2m, isDay: c.is_day === 1, time: c.time,
    },
    daily,
    hourly: h ? (h.time as string[]).map((time, i) => ({ time, temp: h.temperature_2m[i], precipProb: h.precipitation_probability?.[i] ?? 0, code: h.weather_code[i] })) : undefined,
  }
}

/** Coduri WMO → text în română + iconiță. */
export function describe(code: number): { text: string; icon: string } {
  if (code === 0) return { text: 'senin', icon: '☀️' }
  if (code === 1) return { text: 'predominant senin', icon: '🌤️' }
  if (code === 2) return { text: 'parțial noros', icon: '⛅' }
  if (code === 3) return { text: 'înnorat', icon: '☁️' }
  if (code === 45 || code === 48) return { text: 'ceață', icon: '🌫️' }
  if (code >= 51 && code <= 57) return { text: 'burniță', icon: '🌦️' }
  if (code >= 61 && code <= 67) return { text: code >= 65 ? 'ploaie puternică' : 'ploaie', icon: '🌧️' }
  if (code >= 71 && code <= 77) return { text: code >= 75 ? 'ninsoare abundentă' : 'ninsoare', icon: '🌨️' }
  if (code >= 80 && code <= 82) return { text: 'averse', icon: '🌧️' }
  if (code === 85 || code === 86) return { text: 'averse de ninsoare', icon: '🌨️' }
  if (code >= 95) return { text: 'furtună', icon: '⛈️' }
  return { text: 'variabil', icon: '🌡️' }
}

const isRainCode = (c: number) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95
const isSnowCode = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86

export const willRain = (d: DayForecast) => d.precipProb >= 50 || (isRainCode(d.code) && d.precipProb >= 30)
export const willSnow = (d: DayForecast) => d.snowSum > 0.2 || isSnowCode(d.code)

/** Sfaturi practice pentru o zi. */
export function advice(d: DayForecast): string[] {
  const out: string[] = []
  if (willSnow(d)) out.push('Încălțăminte bună — ninge.')
  else if (willRain(d)) out.push('Luați umbrela.')
  if (d.tMin <= -5) out.push('Ger serios: mănuși și fular.')
  else if (d.tMax <= 3) out.push('Geaca groasă, e frig.')
  else if (d.tMax <= 12) out.push('O geacă e o idee bună.')
  if (d.tMax >= 32) out.push('Caniculă: apă multă, evitați soarele la prânz.')
  else if (d.tMax >= 27) out.push('Cald — hidratare și ceva subțire.')
  if (d.windMax >= 40) out.push('Vânt puternic, atenție afară.')
  if (d.tMin <= 0 && d.tMax > 0 && !willSnow(d)) out.push('Posibil polei dimineața.')
  if (!out.length) out.push('Vreme bună de ieșit.')
  return out
}

const round = (n: number) => Math.round(n)
const DAYS = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă']

/** „azi” / „mâine” / „vineri” pentru indexul zilei din prognoză. */
export function dayLabel(index: number, date: string): string {
  if (index === 0) return 'azi'
  if (index === 1) return 'mâine'
  const [y, m, dd] = date.split('-').map(Number)
  return DAYS[new Date(y!, m! - 1, dd!).getDay()]!
}

/** Răspunsul lui Jarvis la o întrebare despre vreme. */
export function weatherReply(f: Forecast, day: number, topic: 'general' | 'ploaie' | 'zapada' | 'temperatura', a = 'domnule'): string {
  const i = Math.max(0, Math.min(f.daily.length - 1, day))
  const d = f.daily[i]!
  const label = dayLabel(i, d.date)
  const Label = label[0]!.toUpperCase() + label.slice(1)
  const desc = describe(d.code).text
  const range = `între ${round(d.tMin)} și ${round(d.tMax)} de grade`

  if (topic === 'ploaie') {
    if (willRain(d)) return `Da, ${a}, ${label} sunt șanse de ploaie de ${d.precipProb}%. Luați umbrela.`
    if (willSnow(d)) return `Nu plouă ${label}, dar ninge. ${range[0]!.toUpperCase()}${range.slice(1)}.`
    return `Nu pare să plouă ${label}, ${a} — ${d.precipProb}% șanse. ${Label}: ${desc}.`
  }
  if (topic === 'zapada') {
    if (willSnow(d)) return `Da, ${label} ninge${d.snowSum ? ` (~${Math.round(d.snowSum)} cm)` : ''}. ${Label}: ${range}.`
    return `Nu e prevăzută zăpadă ${label}, ${a}. ${Label}: ${desc}, ${range}.`
  }
  if (i === 0) {
    const c = f.current
    const now = `Acum în Roman sunt ${round(c.temp)} grade${round(c.feels) !== round(c.temp) ? `, resimțite ca ${round(c.feels)}` : ''}, ${describe(c.code).text}.`
    if (topic === 'temperatura') return `${now} Azi ${range}.`
    return `${now} Azi ${range}. ${advice(d)[0]}`
  }
  return `${Label} în Roman: ${desc}, ${range}${d.precipProb >= 30 ? `, ${d.precipProb}% șanse de precipitații` : ''}. ${advice(d)[0]}`
}

const CACHE_KEY = 'jarvis.weather'
const TTL = 30 * 60 * 1000

function readCache(): Forecast | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? (JSON.parse(raw) as Forecast) : undefined
  } catch { return undefined }
}

/**
 * Prognoza (cache 30 min). Fără internet → ultima prognoză salvată (dacă există).
 * `fetchFn` injectabil pt. teste.
 */
export async function getForecast(opts: { fetchFn?: typeof fetch; now?: number; force?: boolean } = {}): Promise<Forecast> {
  const now = opts.now ?? Date.now()
  const cached = readCache()
  if (!opts.force && cached && now - cached.fetchedAt < TTL) return cached
  try {
    const res = await (opts.fetchFn ?? fetch)(WEATHER_URL)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const f = parseOpenMeteo(await res.json(), now)
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(f)) } catch { /* fără stocare */ }
    return f
  } catch (e) {
    if (cached) return cached
    throw e
  }
}
