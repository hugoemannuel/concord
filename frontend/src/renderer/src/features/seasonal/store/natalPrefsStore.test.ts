import { beforeEach, describe, expect, it, vi } from 'vitest'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size
    }
  }
}

beforeEach(() => {
  vi.resetModules()
  globalThis.localStorage = memoryStorage()
})

describe('opções do tema de Natal', () => {
  it('começa com neve, sons e o Papai Noel ligados', async () => {
    const { useNatalPrefsStore } = await import('./natalPrefsStore')
    expect(useNatalPrefsStore.getState()).toMatchObject({ snow: true, sounds: true, fun: true })
  })

  it('abre com o que a pessoa deixou salvo', async () => {
    localStorage.setItem('salinha.natal.2026', JSON.stringify({ snow: false }))
    const { useNatalPrefsStore } = await import('./natalPrefsStore')
    expect(useNatalPrefsStore.getState()).toMatchObject({ snow: false, sounds: true })
  })

  it('desligar a neve ou os sons vale na hora, fica salvo e não mexe na camada', async () => {
    const { useNatalPrefsStore } = await import('./natalPrefsStore')
    useNatalPrefsStore.getState().setSnow(false)
    useNatalPrefsStore.getState().setSounds(false)
    useNatalPrefsStore.getState().setFun(false)
    expect(useNatalPrefsStore.getState()).toMatchObject({ snow: false, sounds: false, fun: false })
    expect(JSON.parse(localStorage.getItem('salinha.natal.2026')!)).toEqual({
      layer: true,
      chosen: false,
      snow: false,
      sounds: false,
      fun: false
    })
  })
})
