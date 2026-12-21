import { beforeEach, describe, expect, it, vi } from 'vitest'

const saved = new Map<string, string>()
const KEY = 'concord-push-to-talk'

async function load(): Promise<typeof import('./pushToTalkStore')> {
  vi.resetModules()
  return import('./pushToTalkStore')
}

beforeEach(() => {
  saved.clear()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
      removeItem: (k: string) => void saved.delete(k)
    }
  })
})

describe('pushToTalkStore', () => {
  it('guarda modo, tecla e atraso neste aparelho e volta com eles', async () => {
    const { usePushToTalkStore } = await load()
    usePushToTalkStore.getState().setMode('push')
    usePushToTalkStore.getState().setBinding('Mouse3')
    usePushToTalkStore.getState().setReleaseMs(5000)
    expect((await load()).usePushToTalkStore.getState()).toMatchObject({
      mode: 'push',
      binding: 'Mouse3',
      releaseMs: 2000
    })
  })

  it('valor estragado volta ao padrão sem quebrar o app', async () => {
    saved.set(KEY, JSON.stringify({ state: { mode: 'grito', binding: 7, releaseMs: null }, version: 0 }))
    expect((await load()).usePushToTalkStore.getState()).toMatchObject({
      mode: 'voice',
      binding: null,
      releaseMs: 200
    })
  })
})
