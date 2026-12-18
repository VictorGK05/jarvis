import { describe, expect, it } from 'vitest'
import type { Device } from '../data/models'
import { ago, detectDevice, resumeTarget } from './device'

describe('dispozitive', () => {
  it.each([
    ['Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', 'telefon', 'Android · Chrome'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'telefon', 'iPhone · Safari'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0', 'pc', 'Windows · Edge'],
    ['Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'tableta', 'Android · Chrome'],
  ])('%s', (ua, kind, platform) => {
    expect(detectDevice(ua)).toMatchObject({ kind, platform })
  })

  it('iPad cu user-agent de Mac', () => {
    expect(detectDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 5).kind).toBe('tableta')
  })

  it('reluare: cel mai recent context concret', () => {
    const dev = (id: string, lastSeenAt: number, type?: 'note' | 'module'): Device => ({
      id, name: id, kind: 'pc', platform: '', lastSeenAt, createdAt: 0, updatedAt: 0,
      lastContext: type ? { type, label: id, path: `/${id}` } : undefined,
    })
    expect(resumeTarget([dev('a', 10, 'note'), dev('b', 20, 'module'), dev('c', 30)])?.device.id).toBe('a')
    expect(resumeTarget([dev('b', 20, 'module')])).toBeUndefined()
  })

  it('timp relativ', () => {
    const now = 10 * 86400000
    expect(ago(now - 20000, now)).toBe('acum')
    expect(ago(now - 5 * 60000, now)).toBe('acum 5 minute')
    expect(ago(now - 25 * 60000, now)).toBe('acum 25 de minute')
    expect(ago(now - 2 * 3600000, now)).toBe('acum 2 ore')
    expect(ago(now - 26 * 3600000, now)).toBe('ieri')
  })
})
