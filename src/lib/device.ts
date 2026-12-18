import type { Device, DeviceContext, DeviceKind } from '../data/models'

/** Tipul și platforma din user-agent (fără biblioteci). */
export function detectDevice(ua: string, touchPoints = 0): { kind: DeviceKind; platform: string; name: string } {
  const os = /android/i.test(ua) ? 'Android' : /iphone|ipod/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) || (/macintosh/i.test(ua) && touchPoints > 1) ? 'iPad'
    : /windows/i.test(ua) ? 'Windows' : /mac os x|macintosh/i.test(ua) ? 'Mac' : /cros/i.test(ua) ? 'ChromeOS' : /linux/i.test(ua) ? 'Linux' : 'Necunoscut'
  const browser = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /firefox|fxios/i.test(ua) ? 'Firefox'
    : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'Browser'
  const tablet = os === 'iPad' || (os === 'Android' && !/mobile/i.test(ua))
  const kind: DeviceKind = tablet ? 'tableta' : os === 'Android' || os === 'iPhone' ? 'telefon' : 'pc'
  const name = kind === 'telefon' ? `Telefon (${os})` : kind === 'tableta' ? `Tabletă (${os})` : `PC (${os})`
  return { kind, platform: `${os} · ${browser}`, name }
}

const KEY = 'jarvis.deviceId'
let memoryId: string | undefined

/** Id-ul acestui dispozitiv (salvat local, în acest browser). */
export function getDeviceId(): string | undefined {
  try { return localStorage.getItem(KEY) ?? memoryId } catch { return memoryId }
}
export function setDeviceId(id: string): void {
  memoryId = id
  try { localStorage.setItem(KEY, id) } catch { /* doar în memorie */ }
}

/** Contextul la care merită să revii: cel mai recent cu un element concret (notiță, proiect, design). */
export function resumeTarget(devices: Device[]): { device: Device; context: DeviceContext } | undefined {
  const withCtx = devices.filter((d) => d.lastContext && d.lastContext.type !== 'module').sort((a, b) => b.lastSeenAt - a.lastSeenAt)
  const d = withCtx[0]
  return d ? { device: d, context: d.lastContext! } : undefined
}

/** „acum”, „acum 5 minute”, „acum 2 ore”, „ieri”, „acum 3 zile” */
export function ago(ms: number, now: number): string {
  const m = Math.round((now - ms) / 60000)
  if (m < 1) return 'acum'
  if (m < 60) return m === 1 ? 'acum un minut' : `acum ${m} ${m < 20 ? 'minute' : 'de minute'}`
  const h = Math.round(m / 60)
  if (h < 24) return h === 1 ? 'acum o oră' : `acum ${h} ${h < 20 ? 'ore' : 'de ore'}`
  const d = Math.round(h / 24)
  return d === 1 ? 'ieri' : `acum ${d} ${d < 20 ? 'zile' : 'de zile'}`
}

const LABEL = { note: 'notița', project: 'proiectul', design: 'designul', module: 'pagina' } as const
export const contextPhrase = (c: DeviceContext) => `${LABEL[c.type]} „${c.label}”`
