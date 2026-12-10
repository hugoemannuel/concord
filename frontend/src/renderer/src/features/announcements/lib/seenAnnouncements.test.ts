import { afterEach, describe, expect, it, vi } from 'vitest'
import { SEEN_KEY, markAnnouncementSeen, readSeenAnnouncements } from './seenAnnouncements'

function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = { ...initial }
  return {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v
    },
    removeItem: (k: string) => {
      delete data[k]
    },
    clear: () => {},
    key: () => null,
    length: 0
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('anúncios vistos', () => {
  it('grava e lê os ids, sem repetir', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    markAnnouncementSeen('rank-global-servidores')
    markAnnouncementSeen('rank-global-servidores')
    expect(readSeenAnnouncements()).toEqual(['rank-global-servidores'])
    expect(localStorage.getItem(SEEN_KEY)).toBe('["rank-global-servidores"]')
  })

  it('valor corrompido ou que não é lista de textos vira vazio', () => {
    for (const raw of ['{', '"x"', '{"a":1}', '[1,2]']) {
      vi.stubGlobal('localStorage', fakeStorage({ [SEEN_KEY]: raw }))
      expect(readSeenAnnouncements()).toEqual([])
    }
  })

  it('storage bloqueado: lê vazio e gravar não quebra', () => {
    const broken = fakeStorage()
    broken.getItem = () => {
      throw new Error('bloqueado')
    }
    broken.setItem = () => {
      throw new Error('cheio')
    }
    vi.stubGlobal('localStorage', broken)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(readSeenAnnouncements()).toEqual([])
    expect(() => markAnnouncementSeen('x')).not.toThrow()
  })
})
