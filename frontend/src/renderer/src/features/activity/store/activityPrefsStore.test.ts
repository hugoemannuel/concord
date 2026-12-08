import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFS, itemKey } from '../lib/activityPrefs'
import { readLegacyPrefs, useActivityPrefsStore } from './activityPrefsStore'

const key = itemKey('jogo', 'VALORANT')

beforeEach(() => {
  useActivityPrefsStore.setState({ ...DEFAULT_PREFS })
  vi.useFakeTimers()
  vi.setSystemTime(10_000)
})

describe('activityPrefsStore', () => {
  it('registra o visto e muda as escolhas de um item', () => {
    const s = useActivityPrefsStore.getState()
    s.noteSeen('jogo', 'VALORANT')
    s.setItem(key, { on: false, showTime: false })
    expect(useActivityPrefsStore.getState().items[key]).toMatchObject({
      on: false,
      showTime: false,
      lastSeen: 10_000
    })
  })

  it('setItem num item desconhecido não faz nada', () => {
    useActivityPrefsStore.getState().setItem(key, { on: false })
    expect(useActivityPrefsStore.getState().items).toEqual({})
  })

  it('pausa por 1 hora, retoma e desligar o geral tira a pausa', () => {
    const s = useActivityPrefsStore.getState()
    s.pause()
    expect(useActivityPrefsStore.getState().pausedUntil).toBe(10_000 + 3_600_000)
    s.resume()
    expect(useActivityPrefsStore.getState().pausedUntil).toBeNull()
    s.pause()
    s.setSharing(false)
    expect(useActivityPrefsStore.getState()).toMatchObject({ sharing: false, pausedUntil: null })
  })

  it('itens novos e outros jogos da Steam', () => {
    const s = useActivityPrefsStore.getState()
    s.setNewItemsShown(false)
    s.setSteamOthers(false)
    expect(useActivityPrefsStore.getState()).toMatchObject({
      newItemsShown: false,
      steamOthers: false
    })
  })
})

describe('readLegacyPrefs', () => {
  it('lê as opções antigas guardadas no navegador', () => {
    const storage = new Map<string, string>([
      ['concord-presence-activity-prefs', JSON.stringify({ state: { enabled: false } })],
      ['concord-listening-prefs', JSON.stringify({ state: { enabled: true } })]
    ])
    expect(readLegacyPrefs((k) => storage.get(k) ?? null)).toEqual({
      legacyHidden: { jogo: true }
    })
  })

  it('sem nada guardado (ou lixo), tudo ligado', () => {
    expect(readLegacyPrefs(() => null)).toEqual({})
    expect(readLegacyPrefs(() => '{oops')).toEqual({})
  })
})
