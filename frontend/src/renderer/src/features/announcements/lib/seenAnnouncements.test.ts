import { afterEach, describe, expect, it, vi } from 'vitest'
import { SEEN_KEY, markAnnouncementSeen, onSeenElsewhere, readSeenAnnouncements } from './seenAnnouncements'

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

describe('visto em outra aba', () => {
  it('relê a lista só quando é a chave dos anúncios, até desligar', () => {
    vi.stubGlobal('localStorage', fakeStorage({ [SEEN_KEY]: '["aviso:1"]' }))
    const win = new EventTarget()
    const onChange = vi.fn()
    const fire = (key: string): boolean => win.dispatchEvent(Object.assign(new Event('storage'), { key }))
    const stop = onSeenElsewhere(win, onChange)
    fire('outra')
    expect(onChange).not.toHaveBeenCalled()
    fire(SEEN_KEY)
    expect(onChange).toHaveBeenCalledWith(['aviso:1'])
    stop()
    fire(SEEN_KEY)
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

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
