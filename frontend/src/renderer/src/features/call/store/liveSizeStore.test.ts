import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const disk = new Map<string, string>()
const storage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, v),
  removeItem: (k: string) => void disk.delete(k)
}
/** Abre o app de novo: o store nasce lendo o que ficou guardado. */
const reopen = async (): Promise<typeof import('./liveSizeStore').useLiveSizeStore> => {
  vi.resetModules()
  return (await import('./liveSizeStore')).useLiveSizeStore
}

describe('liveSizeStore', () => {
  beforeEach(() => {
    disk.clear()
    vi.stubGlobal('localStorage', storage)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('nunca mexeu: tudo no tamanho de sempre', async () => {
    const { stage, mini, split, chat } = (await reopen()).getState()
    expect([stage, mini, split, chat]).toEqual([null, null, null, null])
  })

  it('o tamanho escolhido volta ao abrir o app de novo, cada um no seu', async () => {
    const store = await reopen()
    store.getState().setSize('stage', 0.6)
    store.getState().setSize('mini', 480)
    expect(store.getState().stage).toBe(0.6)
    const { stage, mini, split } = (await reopen()).getState()
    expect([stage, mini, split]).toEqual([0.6, 480, null])
  })

  it('voltar ao padrão apaga a escolha', async () => {
    const store = await reopen()
    store.getState().setSize('split', 0.5)
    store.getState().resetSize('split')
    expect(store.getState().split).toBeNull()
    expect((await reopen()).getState().split).toBeNull()
  })

  it('sem armazenamento, vale até fechar o app', async () => {
    const fail = (): never => {
      throw new Error('bloqueado')
    }
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail, removeItem: fail })
    const store = await reopen()
    store.getState().setSize('chat', 500)
    expect(store.getState().chat).toBe(500)
    store.getState().resetSize('chat')
    expect(store.getState().chat).toBeNull()
  })
})
